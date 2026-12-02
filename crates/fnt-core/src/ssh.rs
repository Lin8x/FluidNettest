//! SSH client: connect with a password or key, check the host key, run commands, open a shell.
//!
//! Host keys are trusted on first use: the caller stores the fingerprint it got back and passes
//! it on later connections, and a changed key is refused.

use crate::{err, Res};
use russh::client::{self, Handle};
use russh::ChannelMsg;
use serde::{Deserialize, Serialize};
use std::sync::{Arc, Mutex};
use std::time::Duration;

#[derive(Debug, Clone, Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Conn {
    pub host: String,
    #[serde(default = "port22")]
    pub port: u16,
    pub username: String,
    #[serde(default)]
    pub password: Option<String>,
    #[serde(default)]
    pub private_key: Option<String>,
    #[serde(default)]
    pub passphrase: Option<String>,
    /// SHA-256 fingerprint recorded on the first connection.
    #[serde(default)]
    pub fingerprint: Option<String>,
}
fn port22() -> u16 {
    22
}

pub struct Client {
    expected: Option<String>,
    seen: Arc<Mutex<Option<String>>>,
}

impl client::Handler for Client {
    type Error = russh::Error;
    async fn check_server_key(&mut self, key: &russh::keys::PublicKeyOrCertificate) -> Result<bool, Self::Error> {
        let data = match key {
            russh::keys::PublicKeyOrCertificate::PublicKey { key, .. } => key.key_data().clone(),
            russh::keys::PublicKeyOrCertificate::Certificate(c) => c.public_key().clone(),
        };
        let fp = data.fingerprint(russh::keys::HashAlg::Sha256).to_string();
        *self.seen.lock().unwrap() = Some(fp.clone());
        Ok(match &self.expected {
            Some(e) if !e.is_empty() => *e == fp,
            _ => true,
        })
    }
}

pub type Session = Handle<Client>;

/// Connects and signs in. Returns the session and the server's key fingerprint.
pub async fn connect(c: &Conn) -> Res<(Session, String)> {
    let seen = Arc::new(Mutex::new(None));
    let handler = Client {
        expected: c.fingerprint.clone(),
        seen: seen.clone(),
    };
    let config = Arc::new(client::Config {
        inactivity_timeout: Some(Duration::from_secs(600)),
        keepalive_interval: Some(Duration::from_secs(30)),
        ..Default::default()
    });
    let host = crate::scope::host_of(&c.host);
    let connect = client::connect(config, (host.as_str(), c.port), handler);
    let mut session = match tokio::time::timeout(Duration::from_secs(20), connect).await {
        Err(_) => return Err(format!("Timed out connecting to {host}:{}", c.port)),
        Ok(Err(e)) => {
            let fp = seen.lock().unwrap().clone();
            return Err(match (fp, &c.fingerprint) {
                (Some(fp), Some(exp)) if !exp.is_empty() && fp != *exp => format!(
                    "The server's host key changed (now {fp}, saved {exp}). This can mean someone is intercepting the connection. If you reinstalled the server, clear the saved key and connect again."
                ),
                _ => format!("Can't connect to {host}:{}: {e}", c.port),
            });
        }
        Ok(Ok(s)) => s,
    };
    let fingerprint = seen.lock().unwrap().clone().unwrap_or_default();
    let mut ok = false;
    if let Some(pem) = c.private_key.as_deref().filter(|k| !k.trim().is_empty()) {
        let key = russh::keys::decode_secret_key(pem, c.passphrase.as_deref().filter(|p| !p.is_empty()))
            .map_err(err("Can't read the private key"))?;
        let hash = session
            .best_supported_rsa_hash()
            .await
            .map_err(err("Negotiating the key type"))?
            .flatten();
        ok = session
            .authenticate_publickey(
                &c.username,
                russh::keys::PrivateKeyWithHashAlg::new(Arc::new(key), hash),
            )
            .await
            .map_err(err("Key sign-in"))?
            .success();
    }
    if !ok {
        if let Some(pw) = c.password.as_deref().filter(|p| !p.is_empty()) {
            ok = session
                .authenticate_password(&c.username, pw)
                .await
                .map_err(err("Password sign-in"))?
                .success();
        }
    }
    if !ok {
        return Err("The server didn't accept the user name, password or key.".into());
    }
    Ok((session, fingerprint))
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct Exec {
    pub command: String,
    pub stdout: String,
    pub stderr: String,
    pub code: Option<u32>,
}

/// Runs one command and collects its output (capped at 4 MiB).
pub async fn exec(s: &Session, command: &str) -> Res<Exec> {
    let mut ch = s.channel_open_session().await.map_err(err("Opening a channel"))?;
    ch.exec(true, command).await.map_err(err("Running the command"))?;
    let (mut out, mut errb, mut code) = (Vec::new(), Vec::new(), None);
    const CAP: usize = 4 << 20;
    loop {
        let msg = tokio::time::timeout(Duration::from_secs(60), ch.wait())
            .await
            .map_err(|_| format!("{command}: timed out"))?;
        match msg {
            Some(ChannelMsg::Data { data }) => {
                if out.len() < CAP {
                    out.extend_from_slice(&data);
                }
            }
            Some(ChannelMsg::ExtendedData { data, .. }) => {
                if errb.len() < CAP {
                    errb.extend_from_slice(&data);
                }
            }
            Some(ChannelMsg::ExitStatus { exit_status }) => code = Some(exit_status),
            Some(_) => {}
            None => break,
        }
    }
    Ok(Exec {
        command: command.into(),
        stdout: String::from_utf8_lossy(&out).into_owned(),
        stderr: String::from_utf8_lossy(&errb).into_owned(),
        code,
    })
}

/// Connects, runs one command, disconnects.
pub async fn run(c: &Conn, command: &str) -> Res<(Exec, String)> {
    let (s, fp) = connect(c).await?;
    let r = exec(&s, command).await;
    let _ = s.disconnect(russh::Disconnect::ByApplication, "", "en").await;
    Ok((r?, fp))
}

/// An interactive shell with a terminal, for the in-app terminal.
pub struct Shell {
    pub session: Session,
    pub channel: russh::Channel<client::Msg>,
}

pub async fn shell(c: &Conn, cols: u32, rows: u32) -> Res<(Shell, String)> {
    let (session, fp) = connect(c).await?;
    let ch = session.channel_open_session().await.map_err(err("Opening a channel"))?;
    ch.request_pty(false, "xterm-256color", cols, rows, 0, 0, &[])
        .await
        .map_err(err("Opening a terminal"))?;
    ch.request_shell(false).await.map_err(err("Starting the shell"))?;
    Ok((Shell { session, channel: ch }, fp))
}
