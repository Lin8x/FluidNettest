// SQLite storage: accounts, linked devices and each account's op log.
//
// The op log is append-only. An op is stored once per account by its ID (pushing it again does
// nothing) and gets a sequence number; clients pull everything after the last number they saw.
// Merging happens on the clients, so the server never needs to understand a lab.

use argon2::password_hash::{PasswordHash, PasswordHasher, PasswordVerifier, SaltString};
use argon2::Argon2;
use rusqlite::{params, Connection, OptionalExtension};
use serde::Serialize;
use sha2::{Digest, Sha256};
use std::path::Path;
use std::sync::{Arc, Mutex};

use crate::totp;

const SCHEMA_VERSION: i64 = 3;
/// The most answers of scheduled checks kept for one account until an app fetches them.
const RESULTS_PER_JOB: i64 = 100;
const RESULTS_BYTES: i64 = 64 << 20;

#[derive(Clone)]
pub struct Db(Arc<Mutex<Connection>>);

#[derive(Debug, Clone, Serialize)]
pub struct User {
    pub id: i64,
    pub name: String,
    pub admin: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct Device {
    pub id: String,
    pub name: String,
    pub created: i64,
    #[serde(rename = "lastSeen")]
    pub last_seen: i64,
    pub current: bool,
}

#[derive(Debug)]
pub enum Error {
    Sql(rusqlite::Error),
    Exists,
    NotFound,
    BadPassword,
    /// A wrong, used or expired two-step, recovery or pairing code.
    BadCode,
    Invalid(String),
}

impl From<rusqlite::Error> for Error {
    fn from(e: rusqlite::Error) -> Self {
        Error::Sql(e)
    }
}

impl std::fmt::Display for Error {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Error::Sql(e) => write!(f, "database error: {e}"),
            Error::Exists => write!(f, "that name is taken"),
            Error::NotFound => write!(f, "not found"),
            Error::BadPassword => write!(f, "wrong name or password"),
            Error::BadCode => write!(f, "that code isn't right, or was already used or expired"),
            Error::Invalid(m) => write!(f, "{m}"),
        }
    }
}

pub type Result<T> = std::result::Result<T, Error>;

pub fn now() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0)
}

fn token_hash(token: &str) -> String {
    hex::encode(Sha256::digest(token.as_bytes()))
}

pub fn random_token() -> String {
    use rand::RngCore;
    let mut b = [0u8; 32];
    rand::rng().fill_bytes(&mut b);
    format!("fnt_{}", hex::encode(b))
}

fn random_id() -> String {
    use rand::RngCore;
    let mut b = [0u8; 8];
    rand::rng().fill_bytes(&mut b);
    hex::encode(b)
}

pub fn valid_name(name: &str) -> Result<String> {
    let n = name.trim();
    if n.is_empty() || n.len() > 64 || n.chars().any(|c| c.is_control()) {
        return Err(Error::Invalid("names are 1 to 64 characters".into()));
    }
    Ok(n.to_string())
}

fn hash_password(pw: &str) -> Result<String> {
    if pw.chars().count() < 8 || pw.len() > 1024 {
        return Err(Error::Invalid("passwords are at least 8 characters".into()));
    }
    use rand::RngCore;
    let mut b = [0u8; 16];
    rand::rng().fill_bytes(&mut b);
    let salt = SaltString::encode_b64(&b).map_err(|e| Error::Invalid(e.to_string()))?;
    Argon2::default()
        .hash_password(pw.as_bytes(), &salt)
        .map(|h| h.to_string())
        .map_err(|e| Error::Invalid(e.to_string()))
}

impl Db {
    pub fn open(dir: &Path) -> Result<Self> {
        std::fs::create_dir_all(dir).map_err(|e| Error::Invalid(format!("can't create {}: {e}", dir.display())))?;
        Self::init(Connection::open(dir.join("fluidnettest.db"))?)
    }

    #[cfg(test)]
    pub fn memory() -> Result<Self> {
        Self::init(Connection::open_in_memory()?)
    }

    fn init(c: Connection) -> Result<Self> {
        c.pragma_update(None, "journal_mode", "WAL")?;
        c.pragma_update(None, "synchronous", "NORMAL")?;
        c.pragma_update(None, "foreign_keys", "ON")?;
        c.busy_timeout(std::time::Duration::from_secs(5))?;
        let v: i64 = c.pragma_query_value(None, "user_version", |r| r.get(0))?;
        if v > SCHEMA_VERSION {
            return Err(Error::Invalid(format!(
                "the database was written by a newer version (schema {v}); update the server or restore a backup"
            )));
        }
        if v < 1 {
            c.execute_batch(
                "BEGIN;
                 CREATE TABLE users (
                   id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE,
                   password TEXT, admin INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL);
                 CREATE TABLE devices (
                   id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                   name TEXT NOT NULL, token TEXT NOT NULL UNIQUE, created INTEGER NOT NULL,
                   last_seen INTEGER NOT NULL);
                 CREATE TABLE ops (
                   seq INTEGER PRIMARY KEY AUTOINCREMENT,
                   user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                   id TEXT NOT NULL, body TEXT NOT NULL, UNIQUE(user_id, id));
                 CREATE INDEX ops_user_seq ON ops(user_id, seq);
                 PRAGMA user_version = 1;
                 COMMIT;",
            )?;
        }
        if v < 2 {
            // Two-step sign-in (TOTP and hashed recovery codes) and one-time pairing codes.
            c.execute_batch(
                "BEGIN;
                 ALTER TABLE users ADD COLUMN totp_secret TEXT;
                 ALTER TABLE users ADD COLUMN totp_pending TEXT;
                 ALTER TABLE users ADD COLUMN totp_last_step INTEGER NOT NULL DEFAULT 0;
                 CREATE TABLE recovery_codes (
                   user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                   hash TEXT NOT NULL, PRIMARY KEY (user_id, hash));
                 CREATE TABLE pairing_codes (
                   hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                   expires INTEGER NOT NULL);
                 PRAGMA user_version = 2;
                 COMMIT;",
            )?;
        }
        if v < 3 {
            // Checks the Agent runs on a schedule, and their answers until an app fetches them.
            c.execute_batch(
                "BEGIN;
                 CREATE TABLE job_plans (
                   user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                   project TEXT NOT NULL, body TEXT NOT NULL, PRIMARY KEY (user_id, project));
                 CREATE TABLE job_runs (
                   user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                   project TEXT NOT NULL, job TEXT NOT NULL, last INTEGER NOT NULL,
                   PRIMARY KEY (user_id, project, job));
                 CREATE TABLE job_results (
                   seq INTEGER PRIMARY KEY AUTOINCREMENT,
                   user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                   project TEXT NOT NULL, job TEXT NOT NULL, at INTEGER NOT NULL, body TEXT NOT NULL);
                 CREATE INDEX job_results_user ON job_results(user_id, seq);
                 PRAGMA user_version = 3;
                 COMMIT;",
            )?;
        }
        Ok(Db(Arc::new(Mutex::new(c))))
    }

    fn with<T>(&self, f: impl FnOnce(&mut Connection) -> Result<T>) -> Result<T> {
        let mut c = self.0.lock().unwrap_or_else(|p| p.into_inner());
        f(&mut c)
    }

    pub fn ready(&self) -> bool {
        self.with(|c| Ok(c.query_row("SELECT 1", [], |r| r.get::<_, i64>(0))?))
            .is_ok()
    }

    // -------------------------------------------------------------- the Agent's schedule

    pub fn set_plan(&self, user: i64, project: &str, body: &str) -> Result<()> {
        self.with(|c| {
            c.execute(
                "INSERT INTO job_plans (user_id, project, body) VALUES (?1, ?2, ?3)
                 ON CONFLICT DO UPDATE SET body = ?3",
                params![user, project, body],
            )?;
            Ok(())
        })
    }

    /// Forgets a project: its schedule and every answer not fetched yet.
    pub fn drop_plan(&self, user: i64, project: &str) -> Result<()> {
        self.with(|c| {
            let t = c.transaction()?;
            for table in ["job_plans", "job_runs", "job_results"] {
                t.execute(
                    &format!("DELETE FROM {table} WHERE user_id = ?1 AND project = ?2"),
                    params![user, project],
                )?;
            }
            Ok(t.commit()?)
        })
    }

    pub fn plans(&self) -> Result<Vec<(User, crate::jobs::Plan)>> {
        self.with(|c| {
            let mut q =
                c.prepare("SELECT u.id, u.name, u.admin, p.body FROM job_plans p JOIN users u ON u.id = p.user_id")?;
            let rows = q.query_map([], |r| {
                let u = User {
                    id: r.get(0)?,
                    name: r.get(1)?,
                    admin: r.get(2)?,
                };
                Ok((u, r.get::<_, String>(3)?))
            })?;
            let mut out = Vec::new();
            for row in rows {
                let (u, body) = row?;
                if let Ok(p) = serde_json::from_str(&body) {
                    out.push((u, p));
                }
            }
            Ok(out)
        })
    }

    pub fn job_last(&self, user: i64, project: &str, job: &str) -> Result<i64> {
        self.with(|c| {
            Ok(c.query_row(
                "SELECT last FROM job_runs WHERE user_id = ?1 AND project = ?2 AND job = ?3",
                params![user, project, job],
                |r| r.get(0),
            )
            .optional()?
            .unwrap_or(0))
        })
    }

    /// Saves a run's answers. Nothing is kept when the project was taken off the schedule meanwhile.
    pub fn job_done(&self, user: i64, project: &str, job: &str, at: i64, body: &str) -> Result<()> {
        self.with(|c| {
            let t = c.transaction()?;
            let on: bool = t.query_row(
                "SELECT EXISTS (SELECT 1 FROM job_plans WHERE user_id = ?1 AND project = ?2)",
                params![user, project],
                |r| r.get(0),
            )?;
            if !on {
                return Ok(());
            }
            t.execute(
                "INSERT INTO job_runs (user_id, project, job, last) VALUES (?1, ?2, ?3, ?4)
                 ON CONFLICT DO UPDATE SET last = ?4",
                params![user, project, job, at],
            )?;
            t.execute(
                "INSERT INTO job_results (user_id, project, job, at, body) VALUES (?1, ?2, ?3, ?4, ?5)",
                params![user, project, job, at, body],
            )?;
            t.execute(
                "DELETE FROM job_results WHERE user_id = ?1 AND project = ?2 AND job = ?3 AND seq NOT IN
                   (SELECT seq FROM job_results WHERE user_id = ?1 AND project = ?2 AND job = ?3
                    ORDER BY seq DESC LIMIT ?4)",
                params![user, project, job, RESULTS_PER_JOB],
            )?;
            // The oldest go first when an account's answers take too much room.
            t.execute(
                "DELETE FROM job_results WHERE seq IN (SELECT seq FROM
                   (SELECT seq, SUM(length(body)) OVER (ORDER BY seq DESC) AS total
                    FROM job_results WHERE user_id = ?1) WHERE total > ?2)",
                params![user, RESULTS_BYTES],
            )?;
            Ok(t.commit()?)
        })
    }

    /// Answers waiting for an app, oldest first: (seq, project, job, at).
    pub fn job_results(&self, user: i64) -> Result<Vec<(i64, String, String, i64)>> {
        self.with(|c| {
            let mut q = c.prepare("SELECT seq, project, job, at FROM job_results WHERE user_id = ?1 ORDER BY seq")?;
            let rows = q.query_map([user], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?)))?;
            Ok(rows.collect::<std::result::Result<_, _>>()?)
        })
    }

    pub fn job_result(&self, user: i64, seq: i64) -> Result<String> {
        self.with(|c| {
            c.query_row(
                "SELECT body FROM job_results WHERE user_id = ?1 AND seq = ?2",
                params![user, seq],
                |r| r.get(0),
            )
            .optional()?
            .ok_or(Error::NotFound)
        })
    }

    pub fn drop_job_result(&self, user: i64, seq: i64) -> Result<()> {
        self.with(|c| {
            c.execute(
                "DELETE FROM job_results WHERE user_id = ?1 AND seq = ?2",
                params![user, seq],
            )?;
            Ok(())
        })
    }

    pub fn user_count(&self) -> Result<i64> {
        self.with(|c| Ok(c.query_row("SELECT count(*) FROM users", [], |r| r.get(0))?))
    }

    /// Adds an account. `password` is None for accounts that sign in through SSO only.
    pub fn add_user(&self, name: &str, password: Option<&str>, admin: bool) -> Result<User> {
        let name = valid_name(name)?;
        let hash = password.map(hash_password).transpose()?;
        self.with(|c| {
            let r = c.execute(
                "INSERT INTO users (name, password, admin, created) VALUES (?1, ?2, ?3, ?4)",
                params![name, hash, admin, now()],
            );
            match r {
                Err(rusqlite::Error::SqliteFailure(e, _)) if e.code == rusqlite::ErrorCode::ConstraintViolation => {
                    Err(Error::Exists)
                }
                Err(e) => Err(e.into()),
                Ok(_) => Ok(User {
                    id: c.last_insert_rowid(),
                    name: name.clone(),
                    admin,
                }),
            }
        })
    }

    pub fn user_by_name(&self, name: &str) -> Result<Option<User>> {
        self.with(|c| {
            Ok(c.query_row(
                "SELECT id, name, admin FROM users WHERE name = ?1",
                [name.trim()],
                |r| {
                    Ok(User {
                        id: r.get(0)?,
                        name: r.get(1)?,
                        admin: r.get(2)?,
                    })
                },
            )
            .optional()?)
        })
    }

    pub fn check_password(&self, name: &str, password: &str) -> Result<User> {
        let row: Option<(i64, String, bool, Option<String>)> = self.with(|c| {
            Ok(c.query_row(
                "SELECT id, name, admin, password FROM users WHERE name = ?1",
                [name.trim()],
                |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?)),
            )
            .optional()?)
        })?;
        // Hash even when the account doesn't exist, so timing doesn't reveal which names exist.
        static DUMMY: std::sync::OnceLock<String> = std::sync::OnceLock::new();
        let dummy = DUMMY.get_or_init(|| hash_password("not a real password").unwrap_or_default());
        let stored = row.as_ref().and_then(|r| r.3.clone()).unwrap_or_else(|| dummy.clone());
        let ok = PasswordHash::new(&stored)
            .map(|h| Argon2::default().verify_password(password.as_bytes(), &h).is_ok())
            .unwrap_or(false);
        match row {
            Some((id, name, admin, Some(_))) if ok => Ok(User { id, name, admin }),
            _ => Err(Error::BadPassword),
        }
    }

    pub fn set_password(&self, name: &str, password: &str) -> Result<()> {
        let hash = hash_password(password)?;
        self.with(|c| {
            match c.execute(
                "UPDATE users SET password = ?1 WHERE name = ?2",
                params![hash, name.trim()],
            )? {
                0 => Err(Error::NotFound),
                _ => Ok(()),
            }
        })
    }

    pub fn delete_user(&self, name: &str) -> Result<()> {
        self.with(
            |c| match c.execute("DELETE FROM users WHERE name = ?1", [name.trim()])? {
                0 => Err(Error::NotFound),
                _ => Ok(()),
            },
        )
    }

    pub fn users(&self) -> Result<Vec<(User, i64, i64)>> {
        self.with(|c| {
            let mut s = c.prepare(
                "SELECT u.id, u.name, u.admin,
                   (SELECT count(*) FROM devices d WHERE d.user_id = u.id),
                   (SELECT count(*) FROM ops o WHERE o.user_id = u.id)
                 FROM users u ORDER BY u.name",
            )?;
            let rows = s.query_map([], |r| {
                Ok((
                    User {
                        id: r.get(0)?,
                        name: r.get(1)?,
                        admin: r.get(2)?,
                    },
                    r.get(3)?,
                    r.get(4)?,
                ))
            })?;
            Ok(rows.collect::<std::result::Result<_, _>>()?)
        })
    }

    /// Links a new device to an account and returns its token (shown once, stored only as a hash).
    pub fn add_device(&self, user: i64, name: &str) -> Result<(String, String)> {
        let name = valid_name(name).unwrap_or_else(|_| "Device".into());
        let id = random_id();
        let token = random_token();
        self.with(|c| {
            c.execute(
                "INSERT INTO devices (id, user_id, name, token, created, last_seen) VALUES (?1, ?2, ?3, ?4, ?5, ?5)",
                params![id, user, name, token_hash(&token), now()],
            )?;
            Ok(())
        })?;
        Ok((id, token))
    }

    /// The account and device a token belongs to. Updates the device's last-seen time.
    pub fn authenticate(&self, token: &str) -> Result<Option<(User, String)>> {
        let h = token_hash(token);
        self.with(|c| {
            let r = c
                .query_row(
                    "SELECT u.id, u.name, u.admin, d.id, d.last_seen FROM devices d JOIN users u ON u.id = d.user_id WHERE d.token = ?1",
                    [&h],
                    |r| Ok((User { id: r.get(0)?, name: r.get(1)?, admin: r.get(2)? }, r.get::<_, String>(3)?, r.get::<_, i64>(4)?)),
                )
                .optional()?;
            if let Some((_, dev, seen)) = &r {
                // Write at most once a minute.
                if now() - seen > 60 {
                    c.execute("UPDATE devices SET last_seen = ?1 WHERE id = ?2", params![now(), dev])?;
                }
            }
            Ok(r.map(|(u, d, _)| (u, d)))
        })
    }

    pub fn devices(&self, user: i64, current: &str) -> Result<Vec<Device>> {
        self.with(|c| {
            let mut s = c.prepare(
                "SELECT id, name, created, last_seen FROM devices WHERE user_id = ?1 ORDER BY last_seen DESC",
            )?;
            let rows = s.query_map([user], |r| {
                let id: String = r.get(0)?;
                Ok(Device {
                    current: id == current,
                    id,
                    name: r.get(1)?,
                    created: r.get(2)?,
                    last_seen: r.get(3)?,
                })
            })?;
            Ok(rows.collect::<std::result::Result<_, _>>()?)
        })
    }

    pub fn revoke_device(&self, user: i64, id: &str) -> Result<()> {
        self.with(
            |c| match c.execute("DELETE FROM devices WHERE id = ?1 AND user_id = ?2", params![id, user])? {
                0 => Err(Error::NotFound),
                _ => Ok(()),
            },
        )
    }

    pub fn rename_device(&self, user: i64, id: &str, name: &str) -> Result<()> {
        let name = valid_name(name)?;
        self.with(|c| {
            match c.execute(
                "UPDATE devices SET name = ?1 WHERE id = ?2 AND user_id = ?3",
                params![name, id, user],
            )? {
                0 => Err(Error::NotFound),
                _ => Ok(()),
            }
        })
    }

    /// Stores ops (id, JSON body). Ops already stored are skipped. Returns how many were new.
    pub fn push(&self, user: i64, ops: &[(String, String)]) -> Result<usize> {
        self.with(|c| {
            let tx = c.transaction()?;
            let mut n = 0;
            {
                let mut s = tx.prepare_cached("INSERT OR IGNORE INTO ops (user_id, id, body) VALUES (?1, ?2, ?3)")?;
                for (id, body) in ops {
                    n += s.execute(params![user, id, body])?;
                }
            }
            tx.commit()?;
            Ok(n)
        })
    }

    /// Ops stored after `since`, oldest first, and the sequence number to ask for next.
    pub fn pull(&self, user: i64, since: i64, limit: i64) -> Result<(Vec<String>, i64)> {
        self.with(|c| {
            let mut s =
                c.prepare_cached("SELECT seq, body FROM ops WHERE user_id = ?1 AND seq > ?2 ORDER BY seq LIMIT ?3")?;
            let mut next = since;
            let mut out = Vec::new();
            for r in s.query_map(params![user, since, limit], |r| {
                Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?))
            })? {
                let (seq, body) = r?;
                next = seq;
                out.push(body);
            }
            Ok((out, next))
        })
    }

    pub fn stats(&self) -> Result<(i64, i64, i64)> {
        self.with(|c| {
            Ok(c.query_row(
                "SELECT (SELECT count(*) FROM users), (SELECT count(*) FROM devices), (SELECT count(*) FROM ops)",
                [],
                |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
            )?)
        })
    }

    // ------------------------------------------------------------ two-step sign-in

    pub fn totp_on(&self, user: i64) -> Result<bool> {
        self.with(|c| {
            Ok(
                c.query_row("SELECT totp_secret IS NOT NULL FROM users WHERE id = ?1", [user], |r| {
                    r.get(0)
                })
                .optional()?
                .unwrap_or(false),
            )
        })
    }

    /// Starts setting up two-step sign-in: a new secret, used only once it's confirmed with a code.
    pub fn totp_begin(&self, user: i64) -> Result<String> {
        let secret = totp::new_secret();
        self.with(|c| {
            c.execute(
                "UPDATE users SET totp_pending = ?1 WHERE id = ?2",
                params![secret, user],
            )?;
            Ok(())
        })?;
        Ok(secret)
    }

    /// Confirms setup with a code from the app. Returns 10 recovery codes (stored only as hashes).
    pub fn totp_enable(&self, user: i64, code: &str) -> Result<Vec<String>> {
        let pending: Option<String> = self.with(|c| {
            Ok(
                c.query_row("SELECT totp_pending FROM users WHERE id = ?1", [user], |r| r.get(0))
                    .optional()?
                    .flatten(),
            )
        })?;
        let secret = pending.ok_or_else(|| Error::Invalid("start setting up two-step sign-in first".into()))?;
        let step = totp::check(&secret, code, now(), 0).ok_or(Error::BadCode)?;
        self.with(|c| {
            c.execute(
                "UPDATE users SET totp_secret = totp_pending, totp_pending = NULL, totp_last_step = ?1 WHERE id = ?2",
                params![step, user],
            )?;
            Ok(())
        })?;
        self.new_recovery_codes(user)
    }

    pub fn totp_disable(&self, user: i64) -> Result<()> {
        self.with(|c| {
            let tx = c.transaction()?;
            tx.execute(
                "UPDATE users SET totp_secret = NULL, totp_pending = NULL, totp_last_step = 0 WHERE id = ?1",
                [user],
            )?;
            tx.execute("DELETE FROM recovery_codes WHERE user_id = ?1", [user])?;
            tx.commit()?;
            Ok(())
        })
    }

    /// Lockout reset from the command line.
    pub fn totp_reset(&self, name: &str) -> Result<()> {
        let u = self.user_by_name(name)?.ok_or(Error::NotFound)?;
        self.totp_disable(u.id)
    }

    pub fn new_recovery_codes(&self, user: i64) -> Result<Vec<String>> {
        let codes: Vec<String> = (0..10).map(|_| totp::typable_code()).collect();
        self.with(|c| {
            let tx = c.transaction()?;
            tx.execute("DELETE FROM recovery_codes WHERE user_id = ?1", [user])?;
            for code in &codes {
                tx.execute(
                    "INSERT OR IGNORE INTO recovery_codes (user_id, hash) VALUES (?1, ?2)",
                    params![user, token_hash(&totp::normalize_code(code))],
                )?;
            }
            tx.commit()?;
            Ok(())
        })?;
        Ok(codes)
    }

    pub fn recovery_codes_left(&self, user: i64) -> Result<i64> {
        self.with(|c| {
            Ok(
                c.query_row("SELECT count(*) FROM recovery_codes WHERE user_id = ?1", [user], |r| {
                    r.get(0)
                })?,
            )
        })
    }

    /// Checks a two-step code: an authenticator code (each usable once) or a recovery code (used up).
    pub fn totp_verify(&self, user: i64, code: &str) -> Result<()> {
        let row: Option<(Option<String>, i64)> = self.with(|c| {
            Ok(c.query_row(
                "SELECT totp_secret, totp_last_step FROM users WHERE id = ?1",
                [user],
                |r| Ok((r.get(0)?, r.get(1)?)),
            )
            .optional()?)
        })?;
        let Some((Some(secret), last)) = row else { return Ok(()) };
        if let Some(step) = totp::check(&secret, code, now(), last) {
            return self.with(|c| {
                // Only moves forward, so two requests racing with the same code can't both pass.
                match c.execute(
                    "UPDATE users SET totp_last_step = ?1 WHERE id = ?2 AND totp_last_step < ?1",
                    params![step, user],
                )? {
                    0 => Err(Error::BadCode),
                    _ => Ok(()),
                }
            });
        }
        let h = token_hash(&totp::normalize_code(code));
        self.with(|c| {
            match c.execute(
                "DELETE FROM recovery_codes WHERE user_id = ?1 AND hash = ?2",
                params![user, h],
            )? {
                0 => Err(Error::BadCode),
                _ => Ok(()),
            }
        })
    }

    // ------------------------------------------------------------ pairing codes

    /// A one-time code that links one more device to this account, valid for 10 minutes.
    pub fn pairing_create(&self, user: i64) -> Result<(String, i64)> {
        let code = totp::typable_code();
        let expires = now() + 600;
        self.with(|c| {
            c.execute("DELETE FROM pairing_codes WHERE expires < ?1", [now()])?;
            c.execute(
                "INSERT INTO pairing_codes (hash, user_id, expires) VALUES (?1, ?2, ?3)",
                params![token_hash(&totp::normalize_code(&code)), user, expires],
            )?;
            Ok(())
        })?;
        Ok((code, expires))
    }

    /// Uses up a pairing code and returns its account. Expired, unknown and used codes all fail alike.
    pub fn pairing_redeem(&self, code: &str) -> Result<User> {
        let h = token_hash(&totp::normalize_code(code));
        self.with(|c| {
            let tx = c.transaction()?;
            let row: Option<(i64, i64)> = tx
                .query_row(
                    "DELETE FROM pairing_codes WHERE hash = ?1 RETURNING user_id, expires",
                    [&h],
                    |r| Ok((r.get(0)?, r.get(1)?)),
                )
                .optional()?;
            tx.commit()?;
            let (uid, _) = row.filter(|(_, e)| *e >= now()).ok_or(Error::BadCode)?;
            Ok(
                c.query_row("SELECT id, name, admin FROM users WHERE id = ?1", [uid], |r| {
                    Ok(User {
                        id: r.get(0)?,
                        name: r.get(1)?,
                        admin: r.get(2)?,
                    })
                })?,
            )
        })
    }

    /// Signs out every device of an account except the current one. Returns how many.
    pub fn revoke_others(&self, user: i64, current: &str) -> Result<usize> {
        self.with(|c| {
            Ok(c.execute(
                "DELETE FROM devices WHERE user_id = ?1 AND id != ?2",
                params![user, current],
            )?)
        })
    }

    /// A consistent copy of the database (for backups) while the server keeps running.
    pub fn backup_to(&self, path: &Path) -> Result<()> {
        let p = path.to_string_lossy().to_string();
        self.with(|c| {
            c.execute("VACUUM INTO ?1", [p])?;
            Ok(())
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accounts_devices_and_ops() {
        let db = Db::memory().unwrap();
        let u = db.add_user("Dana", Some("correct horse"), true).unwrap();
        assert!(matches!(
            db.add_user("dana", Some("whatever123"), false),
            Err(Error::Exists)
        ));
        assert!(matches!(
            db.check_password("Dana", "wrong password"),
            Err(Error::BadPassword)
        ));
        assert!(matches!(
            db.check_password("Nobody", "correct horse"),
            Err(Error::BadPassword)
        ));
        assert_eq!(db.check_password("dana", "correct horse").unwrap().id, u.id);
        assert!(matches!(
            db.add_user("Short", Some("1234"), false),
            Err(Error::Invalid(_))
        ));

        let (dev, token) = db.add_device(u.id, "Laptop").unwrap();
        let (who, d) = db.authenticate(&token).unwrap().unwrap();
        assert_eq!((who.id, d.as_str()), (u.id, dev.as_str()));
        assert!(db.authenticate("fnt_nope").unwrap().is_none());

        assert_eq!(
            db.push(u.id, &[("a".into(), "{}".into()), ("b".into(), "{}".into())])
                .unwrap(),
            2
        );
        assert_eq!(
            db.push(u.id, &[("a".into(), "{}".into()), ("c".into(), "{}".into())])
                .unwrap(),
            1
        );
        let (ops, next) = db.pull(u.id, 0, 2).unwrap();
        assert_eq!(ops.len(), 2);
        let (ops, next) = db.pull(u.id, next, 2).unwrap();
        assert_eq!(ops.len(), 1);
        assert_eq!(db.pull(u.id, next, 2).unwrap().0.len(), 0);

        // Another account never sees these ops.
        let v = db.add_user("Sam", Some("another pass"), false).unwrap();
        assert_eq!(db.pull(v.id, 0, 100).unwrap().0.len(), 0);

        assert_eq!(db.devices(u.id, &dev).unwrap().len(), 1);
        assert!(matches!(db.revoke_device(v.id, &dev), Err(Error::NotFound)));
        db.revoke_device(u.id, &dev).unwrap();
        assert!(db.authenticate(&token).unwrap().is_none());
    }
}
