//! Read-only audits of a Linux server and its Docker containers, over SSH or on this computer.
//!
//! Each audit sends one POSIX shell script made only of commands that read state, and parses the
//! sections it prints. Nothing is installed or changed on the server. Commands that need root say
//! so in the results instead of failing the audit. Secret values are never collected: for
//! environment variables only the names are read.

use crate::{ssh, Check, Res, Severity};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

/// Where to run the audit.
#[derive(Debug, Clone, Deserialize)]
#[serde(tag = "via", rename_all = "lowercase")]
pub enum Target {
    Ssh(ssh::Conn),
    /// This computer (desktop only).
    Local,
}

async fn run_script(t: &Target, script: &str) -> Res<(String, String)> {
    match t {
        Target::Ssh(c) => {
            let (e, fp) = ssh::run(c, script).await?;
            Ok((e.stdout, fp))
        }
        Target::Local => {
            #[cfg(any(target_os = "android", target_os = "ios", target_os = "windows"))]
            {
                Err("Auditing this device isn't available on this platform. Audit a server over SSH instead.".into())
            }
            #[cfg(not(any(target_os = "android", target_os = "ios", target_os = "windows")))]
            {
                let out = tokio::process::Command::new("sh")
                    .arg("-c")
                    .arg(script)
                    .output()
                    .await
                    .map_err(|e| format!("Can't run the audit: {e}"))?;
                Ok((String::from_utf8_lossy(&out.stdout).into_owned(), String::new()))
            }
        }
    }
}

/// Splits `@@name` sections.
pub fn sections(out: &str) -> BTreeMap<String, String> {
    let mut m = BTreeMap::new();
    let mut cur: Option<(String, String)> = None;
    for line in out.lines() {
        if let Some(name) = line.strip_prefix("@@") {
            if let Some((k, v)) = cur.take() {
                m.insert(k, v);
            }
            cur = Some((name.trim().to_string(), String::new()));
        } else if let Some((_, v)) = cur.as_mut() {
            v.push_str(line);
            v.push('\n');
        }
    }
    if let Some((k, v)) = cur {
        m.insert(k, v);
    }
    m
}

pub const SERVER_SCRIPT: &str = r#"export LC_ALL=C PATH="$PATH:/usr/sbin:/sbin"
s() { echo "@@$1"; }
s os; cat /etc/os-release 2>/dev/null
s kernel; uname -srm
s uptime; cat /proc/uptime 2>/dev/null
s whoami; id -u
s apt; command -v apt >/dev/null && apt list --upgradable 2>/dev/null | tail -n +2
s dnf; command -v dnf >/dev/null && timeout 40 dnf -q -C check-update 2>/dev/null | grep -E '^[a-zA-Z0-9]' | head -500
s apk; command -v apk >/dev/null && apk version -l '<' 2>/dev/null | tail -n +2
s reboot; [ -f /var/run/reboot-required ] && echo yes
s listen; (ss -H -tulpn 2>/dev/null || netstat -tulpn 2>/dev/null | tail -n +3)
s sshd; (sshd -T 2>/dev/null || cat /etc/ssh/sshd_config /etc/ssh/sshd_config.d/*.conf 2>/dev/null) | grep -iE '^(permitrootlogin|passwordauthentication|port|pubkeyauthentication|permitemptypasswords|x11forwarding|maxauthtries) '
s ufw; command -v ufw >/dev/null && (ufw status 2>&1 | head -1)
s nft; command -v nft >/dev/null && (nft list ruleset 2>&1 | grep -c . )
s iptables; command -v iptables >/dev/null && (iptables -S 2>&1 | grep -cv '^-P')
s firewalld; command -v firewall-cmd >/dev/null && firewall-cmd --state 2>&1
s uid0; awk -F: '$3==0{print $1}' /etc/passwd
s shells; awk -F: '$7 !~ /(nologin|false|sync|halt|shutdown)$/ {print $1}' /etc/passwd
s emptypw; (awk -F: '$2=="" {print $1}' /etc/shadow 2>/dev/null || echo "@noaccess")
s nopasswd; (grep -rhs NOPASSWD /etc/sudoers /etc/sudoers.d 2>/dev/null | grep -v '^#' ; [ -r /etc/sudoers ] || echo "@noaccess")
s autoupdate; for u in unattended-upgrades apt-daily-upgrade.timer dnf-automatic.timer dnf-automatic-install.timer; do printf '%s %s\n' "$u" "$(systemctl is-enabled $u 2>/dev/null)"; done
s failed; systemctl --failed --no-legend --plain 2>/dev/null | awk '{print $1}'
s running; systemctl list-units --type=service --state=running --no-legend --plain 2>/dev/null | awk '{print $1}'
s protect; for u in fail2ban crowdsec; do printf '%s %s\n' "$u" "$(systemctl is-active $u 2>/dev/null)"; done
s ntp; timedatectl show -p NTPSynchronized --value 2>/dev/null
s aslr; cat /proc/sys/kernel/randomize_va_space 2>/dev/null
s disk; df -P -x tmpfs -x devtmpfs -x squashfs -x overlay 2>/dev/null | tail -n +2
s mem; free -m 2>/dev/null | awk '/^Mem:/ {print $2, $7}'
s docker; command -v docker >/dev/null && echo yes
s end
"#;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Listener {
    pub proto: String,
    pub address: String,
    pub port: u16,
    pub process: String,
    /// Reachable from other machines (not only localhost).
    pub exposed: bool,
}

#[derive(Debug, Serialize)]
pub struct ServerReport {
    pub host: String,
    pub fingerprint: String,
    pub os: String,
    pub kernel: String,
    pub uptime_days: f64,
    pub root: bool,
    pub updates: usize,
    pub security_updates: usize,
    pub listeners: Vec<Listener>,
    pub services: Vec<String>,
    pub failed: Vec<String>,
    pub disks: Vec<(String, u8)>,
    pub docker: bool,
    pub score: u8,
    pub grade: String,
    pub checks: Vec<Check>,
}

pub fn parse_listeners(text: &str) -> Vec<Listener> {
    let mut v = Vec::new();
    for l in text.lines() {
        let f: Vec<&str> = l.split_whitespace().collect();
        if f.len() < 5 {
            continue;
        }
        // ss: Netid State Recv-Q Send-Q Local Peer [Process]; netstat: Proto Recv Send Local Foreign [State] PID/Program
        let (proto, local, rest) = if f[0].starts_with("tcp") || f[0].starts_with("udp") {
            if f[1].chars().all(|c| c.is_ascii_digit()) {
                (f[0], f[3], f.get(6).or(f.get(5)).copied().unwrap_or(""))
            } else {
                (f[0], f[4], f.get(6).copied().unwrap_or(""))
            }
        } else {
            continue;
        };
        let Some((addr, port)) = local.rsplit_once(':') else {
            continue;
        };
        let Ok(port) = port.parse::<u16>() else { continue };
        let addr = addr
            .trim_matches(['[', ']'])
            .split('%')
            .next()
            .unwrap_or("")
            .to_string();
        let process = rest
            .split("((\"")
            .nth(1)
            .and_then(|p| p.split('"').next())
            .map(String::from)
            .unwrap_or_else(|| rest.split('/').nth(1).unwrap_or("").to_string());
        let exposed = !(addr.starts_with("127.") || addr == "::1" || addr == "localhost");
        let proto = if proto.starts_with("tcp") { "tcp" } else { "udp" }.to_string();
        if !v
            .iter()
            .any(|x: &Listener| x.proto == proto && x.port == port && x.address == addr)
        {
            v.push(Listener {
                proto,
                address: addr,
                port,
                process,
                exposed,
            });
        }
    }
    v.sort_by_key(|l| (l.port, l.proto.clone()));
    v
}

fn lines(s: Option<&String>) -> Vec<String> {
    s.map(|t| {
        t.lines()
            .map(str::trim)
            .filter(|l| !l.is_empty())
            .map(String::from)
            .collect()
    })
    .unwrap_or_default()
}

pub fn score(checks: &[Check]) -> (u8, String) {
    crate::http::score(checks)
}

/// Turns the script output into a report. Pure, so it's tested with fixtures.
pub fn analyze_server(host: &str, fingerprint: &str, out: &str) -> ServerReport {
    let sec = sections(out);
    let get = |k: &str| sec.get(k).map(|s| s.trim().to_string()).unwrap_or_default();
    let os = get("os")
        .lines()
        .find_map(|l| l.strip_prefix("PRETTY_NAME="))
        .map(|v| v.trim_matches('"').to_string())
        .unwrap_or_else(|| "Unknown".into());
    let root = get("whoami") == "0";
    let apt = lines(sec.get("apt"));
    let updates = apt.len() + lines(sec.get("dnf")).len() + lines(sec.get("apk")).len();
    let security_updates = apt.iter().filter(|l| l.contains("-security")).count();
    let listeners = parse_listeners(&get("listen"));
    let mut c = vec![];
    let need_root = |what: &str| {
        Check::new(
            "audit.need_root",
            &format!("{what} not checked"),
            Severity::Info,
            "This needs root. Connect as root or a user with read access to check it.",
        )
    };

    if security_updates > 0 {
        c.push(
            Check::new(
                "os.security_updates",
                "Security updates are waiting",
                Severity::High,
                format!("{security_updates} security update(s), {updates} in total."),
            )
            .fix("Install them, for example apt upgrade, and turn on automatic security updates."),
        );
    } else if updates > 0 {
        c.push(
            Check::new(
                "os.updates",
                "Updates are waiting",
                Severity::Low,
                format!("{updates} package update(s)."),
            )
            .fix("Install pending updates."),
        );
    } else {
        c.push(Check::new(
            "os.updated",
            "Packages are up to date",
            Severity::Pass,
            "No pending updates were reported.",
        ));
    }
    if get("reboot") == "yes" {
        c.push(
            Check::new(
                "os.reboot",
                "A reboot is needed",
                Severity::Medium,
                "Updated packages, often the kernel, take effect after a reboot.",
            )
            .fix("Reboot when convenient."),
        );
    }
    let auto = get("autoupdate");
    if auto.lines().any(|l| l.ends_with(" enabled")) {
        c.push(Check::new(
            "os.autoupdate",
            "Automatic updates are on",
            Severity::Pass,
            auto.lines()
                .filter(|l| l.ends_with(" enabled"))
                .map(|l| l.split(' ').next().unwrap_or(""))
                .collect::<Vec<_>>()
                .join(", "),
        ));
    } else if !apt.is_empty()
        || !get("apt").is_empty()
        || os.to_lowercase().contains("debian")
        || os.to_lowercase().contains("ubuntu")
        || os.to_lowercase().contains("fedora")
    {
        c.push(
            Check::new(
                "os.no_autoupdate",
                "Automatic security updates are off",
                Severity::Medium,
                "Neither unattended-upgrades nor dnf-automatic is enabled.",
            )
            .fix("Install and enable unattended-upgrades (Debian/Ubuntu) or dnf-automatic (Fedora/RHEL)."),
        );
    }

    // SSH
    let sshd: BTreeMap<String, String> = get("sshd")
        .lines()
        .filter_map(|l| l.split_once(char::is_whitespace))
        .map(|(k, v)| (k.to_ascii_lowercase(), v.trim().to_ascii_lowercase()))
        .fold(BTreeMap::new(), |mut m, (k, v)| {
            m.entry(k).or_insert(v);
            m
        });
    match sshd.get("permitrootlogin").map(String::as_str) {
        Some("yes") => c.push(
            Check::new(
                "ssh.root_login",
                "SSH allows root to sign in with a password",
                Severity::High,
                "PermitRootLogin yes",
            )
            .fix("Set PermitRootLogin no (or prohibit-password) in sshd_config and sign in as a normal user."),
        ),
        Some(_) => c.push(Check::new(
            "ssh.root_login_ok",
            "SSH root sign-in is restricted",
            Severity::Pass,
            format!("PermitRootLogin {}", sshd["permitrootlogin"]),
        )),
        None => {}
    }
    match sshd.get("passwordauthentication").map(String::as_str) {
        Some("yes") => c.push(
            Check::new(
                "ssh.passwords",
                "SSH accepts passwords",
                Severity::Medium,
                "PasswordAuthentication yes",
            )
            .fix("Use SSH keys and set PasswordAuthentication no."),
        ),
        Some("no") => c.push(Check::new(
            "ssh.keys_only",
            "SSH requires keys",
            Severity::Pass,
            "PasswordAuthentication no",
        )),
        _ => {}
    }
    if sshd.get("permitemptypasswords").map(String::as_str) == Some("yes") {
        c.push(
            Check::new(
                "ssh.empty_passwords",
                "SSH allows empty passwords",
                Severity::Critical,
                "PermitEmptyPasswords yes",
            )
            .fix("Set PermitEmptyPasswords no."),
        );
    }

    // Firewall
    let ufw = get("ufw").to_ascii_lowercase();
    let nft: usize = get("nft").parse().unwrap_or(0);
    let ipt: usize = get("iptables").parse().unwrap_or(0);
    let fwd = get("firewalld").to_ascii_lowercase();
    if ufw.contains("status: active") || fwd == "running" || nft > 8 || ipt > 0 {
        c.push(Check::new(
            "fw.on",
            "A firewall is active",
            Severity::Pass,
            if ufw.contains("active") {
                "ufw is active".to_string()
            } else if fwd == "running" {
                "firewalld is running".into()
            } else {
                "nftables/iptables rules are loaded".into()
            },
        ));
    } else if !root
        && (ufw.contains("root") || ufw.contains("permission") || (get("ufw").is_empty() && get("nft").is_empty()))
    {
        c.push(need_root("Firewall"));
    } else {
        c.push(
            Check::new(
                "fw.off",
                "No firewall rules found",
                Severity::Medium,
                "ufw is inactive and no nftables or iptables rules are loaded.",
            )
            .fix("Turn on a host firewall (ufw, firewalld or nftables) that only allows the services you need."),
        );
    }

    // Accounts
    let uid0: Vec<String> = lines(sec.get("uid0")).into_iter().filter(|u| u != "root").collect();
    if !uid0.is_empty() {
        c.push(
            Check::new(
                "acct.uid0",
                "Accounts other than root have UID 0",
                Severity::Critical,
                uid0.join(", "),
            )
            .fix("Give these accounts their own UID; UID 0 is full root."),
        );
    }
    let empty = get("emptypw");
    if empty.contains("@noaccess") {
        c.push(need_root("Empty passwords"));
    } else if !empty.is_empty() {
        c.push(
            Check::new(
                "acct.empty_password",
                "Accounts with no password",
                Severity::High,
                empty.lines().collect::<Vec<_>>().join(", "),
            )
            .fix("Lock them (passwd -l) or set passwords."),
        );
    }
    let nopw: Vec<String> = lines(sec.get("nopasswd"))
        .into_iter()
        .filter(|l| l != "@noaccess")
        .collect();
    if !nopw.is_empty() {
        c.push(
            Check::new(
                "acct.nopasswd",
                "sudo without a password is allowed",
                Severity::Low,
                nopw.join(" | "),
            )
            .fix("Require a password for sudo unless it's a deliberate automation account."),
        );
    }

    // Services
    let failed = lines(sec.get("failed"));
    if !failed.is_empty() {
        c.push(
            Check::new("svc.failed", "Services have failed", Severity::Low, failed.join(", "))
                .fix("Check them with systemctl status and journalctl -u."),
        );
    }
    let exposed: Vec<&Listener> = listeners.iter().filter(|l| l.exposed).collect();
    let risky: &[(u16, &str)] = &[
        (23, "Telnet"),
        (21, "FTP"),
        (2375, "Docker API without TLS"),
        (6379, "Redis"),
        (27017, "MongoDB"),
        (9200, "Elasticsearch"),
        (11211, "Memcached"),
        (5900, "VNC"),
        (3306, "MySQL"),
        (5432, "PostgreSQL"),
        (111, "RPC portmapper"),
    ];
    for l in &exposed {
        if let Some((_, name)) = risky.iter().find(|(p, _)| *p == l.port) {
            let sev = if matches!(l.port, 23 | 2375 | 6379 | 11211 | 27017 | 9200) {
                Severity::High
            } else {
                Severity::Medium
            };
            c.push(
                Check::new(
                    "net.risky_port",
                    &format!("{name} listens on all interfaces"),
                    sev,
                    format!(
                        "{} port {} on {}{}",
                        l.proto,
                        l.port,
                        l.address,
                        if l.process.is_empty() {
                            String::new()
                        } else {
                            format!(" ({})", l.process)
                        }
                    ),
                )
                .fix("Bind it to 127.0.0.1 or a private interface, or firewall it."),
            );
        }
    }
    if !exposed.is_empty() {
        c.push(Check::new(
            "net.exposed",
            "Services reachable from the network",
            Severity::Info,
            exposed
                .iter()
                .map(|l| {
                    format!(
                        "{}/{}{}",
                        l.port,
                        l.proto,
                        if l.process.is_empty() {
                            String::new()
                        } else {
                            format!(" {}", l.process)
                        }
                    )
                })
                .collect::<Vec<_>>()
                .join(", "),
        ));
    }
    let protect = get("protect");
    if protect.lines().any(|l| l.ends_with(" active")) {
        c.push(Check::new(
            "ssh.bruteforce_ok",
            "Brute-force protection is running",
            Severity::Pass,
            protect
                .lines()
                .filter(|l| l.ends_with(" active"))
                .map(|l| l.split(' ').next().unwrap_or(""))
                .collect::<Vec<_>>()
                .join(", "),
        ));
    } else if exposed.iter().any(|l| l.port == 22) {
        c.push(
            Check::new(
                "ssh.no_bruteforce",
                "No brute-force protection for SSH",
                Severity::Low,
                "Neither fail2ban nor CrowdSec is running.",
            )
            .fix("Install fail2ban or CrowdSec, or allow SSH only from trusted networks."),
        );
    }
    if get("ntp") == "no" {
        c.push(
            Check::new(
                "os.ntp",
                "The clock isn't synchronized",
                Severity::Low,
                "NTPSynchronized=no",
            )
            .fix("Enable systemd-timesyncd or chrony."),
        );
    }
    if matches!(get("aslr").as_str(), "0" | "1") {
        c.push(
            Check::new(
                "os.aslr",
                "Address space randomization is weakened",
                Severity::Medium,
                format!("kernel.randomize_va_space = {}", get("aslr")),
            )
            .fix("Set kernel.randomize_va_space = 2."),
        );
    }
    let mut disks = vec![];
    for l in get("disk").lines() {
        let f: Vec<&str> = l.split_whitespace().collect();
        if f.len() >= 6 {
            if let Ok(p) = f[4].trim_end_matches('%').parse::<u8>() {
                disks.push((f[5].to_string(), p));
                if p >= 90 {
                    c.push(
                        Check::new(
                            "disk.full",
                            &format!("{} is {p}% full", f[5]),
                            if p >= 97 { Severity::High } else { Severity::Medium },
                            l.to_string(),
                        )
                        .fix("Free space or grow the volume."),
                    );
                }
            }
        }
    }
    let (score, grade) = score(&c);
    ServerReport {
        host: host.into(),
        fingerprint: fingerprint.into(),
        os,
        kernel: get("kernel"),
        uptime_days: get("uptime")
            .split_whitespace()
            .next()
            .and_then(|s| s.parse::<f64>().ok())
            .map(|s| (s / 86_400.0 * 10.0).round() / 10.0)
            .unwrap_or(0.0),
        root,
        updates,
        security_updates,
        listeners,
        services: lines(sec.get("running")),
        failed,
        disks,
        docker: get("docker") == "yes",
        score,
        grade,
        checks: c,
    }
}

pub async fn server(t: Target) -> Res<ServerReport> {
    let host = match &t {
        Target::Ssh(c) => c.host.clone(),
        Target::Local => "This computer".into(),
    };
    let (out, fp) = run_script(&t, SERVER_SCRIPT).await?;
    if !out.contains("@@end") {
        return Err("The audit didn't finish. Is this a Linux server with a POSIX shell?".into());
    }
    Ok(analyze_server(&host, &fp, &out))
}

// ------------------------------------------------------------------ Docker

pub const DOCKER_SCRIPT: &str = r#"export LC_ALL=C
D=docker; docker info >/dev/null 2>&1 || { sudo -n docker info >/dev/null 2>&1 && D="sudo -n docker"; }
echo "@@version"; $D version --format '{{.Server.Version}}' 2>&1 | head -1
echo "@@inspect"; ids=$($D ps -aq 2>/dev/null); [ -n "$ids" ] && $D inspect $ids 2>/dev/null
echo "@@images"; $D images -q 2>/dev/null | wc -l
echo "@@dangling"; $D images -q -f dangling=true 2>/dev/null | wc -l
echo "@@socket"; ls -l /var/run/docker.sock 2>/dev/null
echo "@@end"
"#;

#[derive(Debug, Serialize)]
pub struct Container {
    pub name: String,
    pub image: String,
    pub state: String,
    pub ports: Vec<String>,
    pub networks: Vec<String>,
    pub compose_project: String,
    pub checks: Vec<Check>,
}

#[derive(Debug, Serialize)]
pub struct DockerReport {
    pub host: String,
    pub version: String,
    pub images: usize,
    pub dangling: usize,
    pub containers: Vec<Container>,
    pub score: u8,
    pub grade: String,
    pub checks: Vec<Check>,
}

const SECRET_WORDS: &[&str] = &[
    "PASSWORD",
    "PASSWD",
    "SECRET",
    "TOKEN",
    "API_KEY",
    "APIKEY",
    "PRIVATE_KEY",
    "ACCESS_KEY",
];

pub fn analyze_container(v: &serde_json::Value) -> Container {
    let name = v["Name"].as_str().unwrap_or("").trim_start_matches('/').to_string();
    let image = v["Config"]["Image"].as_str().unwrap_or("").to_string();
    let state = v["State"]["Status"].as_str().unwrap_or("").to_string();
    let hc = &v["HostConfig"];
    let mut ports = vec![];
    let mut public_ports = vec![];
    if let Some(m) = v["NetworkSettings"]["Ports"].as_object() {
        for (cport, binds) in m {
            for b in binds.as_array().into_iter().flatten() {
                let ip = b["HostIp"].as_str().unwrap_or("");
                let hp = b["HostPort"].as_str().unwrap_or("");
                ports.push(format!("{}:{hp}->{cport}", if ip.is_empty() { "0.0.0.0" } else { ip }));
                if ip.is_empty() || ip == "0.0.0.0" || ip == "::" {
                    public_ports.push(format!("{hp}->{cport}"));
                }
            }
        }
    }
    ports.sort();
    ports.dedup();
    let networks = v["NetworkSettings"]["Networks"]
        .as_object()
        .map(|m| m.keys().cloned().collect())
        .unwrap_or_default();
    let compose_project = v["Config"]["Labels"]["com.docker.compose.project"]
        .as_str()
        .unwrap_or("")
        .to_string();
    let mut c = vec![];
    if hc["Privileged"].as_bool() == Some(true) {
        c.push(
            Check::new(
                "docker.privileged",
                "Runs privileged",
                Severity::High,
                "A privileged container has full access to the host.",
            )
            .fix("Remove privileged: true and add only the capabilities or devices it needs."),
        );
    }
    let mounts = v["Mounts"].as_array().cloned().unwrap_or_default();
    if mounts.iter().any(|m| {
        m["Source"]
            .as_str()
            .map(|s| s.ends_with("docker.sock"))
            .unwrap_or(false)
    }) {
        c.push(
            Check::new(
                "docker.socket",
                "Has the Docker socket mounted",
                Severity::High,
                "Anything inside can control Docker, which means root on the host.",
            )
            .fix("Remove the socket mount, or use a socket proxy that allows only what it needs."),
        );
    }
    let sensitive = ["/", "/etc", "/root", "/var/run", "/proc", "/sys", "/boot", "/dev"];
    for m in &mounts {
        let src = m["Source"].as_str().unwrap_or("");
        if sensitive.contains(&src) && m["RW"].as_bool() == Some(true) {
            c.push(
                Check::new(
                    "docker.host_mount",
                    &format!("Mounts {src} from the host read-write"),
                    Severity::High,
                    format!("{src} -> {}", m["Destination"].as_str().unwrap_or("")),
                )
                .fix("Mount only the folders it needs, read-only where possible."),
            );
        }
    }
    if hc["NetworkMode"].as_str() == Some("host") {
        c.push(Check::new("docker.host_network", "Uses the host's network", Severity::Low, "network_mode: host shares the host's network stack and ports.").fix("Use a bridge network and publish only the ports it needs, unless it needs host networking (for example discovery)."));
    }
    if hc["PidMode"].as_str() == Some("host") {
        c.push(
            Check::new(
                "docker.host_pid",
                "Shares the host's process namespace",
                Severity::Medium,
                "pid: host",
            )
            .fix("Remove pid: host."),
        );
    }
    let caps: Vec<String> = hc["CapAdd"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(|x| x.as_str().map(String::from))
        .collect();
    let bad: Vec<&String> = caps
        .iter()
        .filter(|c| {
            matches!(
                c.trim_start_matches("CAP_"),
                "SYS_ADMIN" | "ALL" | "SYS_PTRACE" | "SYS_MODULE" | "NET_ADMIN" | "DAC_READ_SEARCH"
            )
        })
        .collect();
    if !bad.is_empty() {
        c.push(
            Check::new(
                "docker.caps",
                "Has powerful capabilities",
                Severity::Medium,
                bad.iter().map(|s| s.as_str()).collect::<Vec<_>>().join(", "),
            )
            .fix("Drop capabilities it doesn't need."),
        );
    }
    let user = v["Config"]["User"].as_str().unwrap_or("");
    if user.is_empty() || user == "root" || user == "0" || user.starts_with("0:") {
        c.push(
            Check::new(
                "docker.root_user",
                "Runs as root inside the container",
                Severity::Low,
                "No non-root user is set.",
            )
            .fix("Set user: to a non-root UID if the image supports it."),
        );
    }
    if image.ends_with(":latest") || !image.contains(':') && !image.contains('@') {
        c.push(
            Check::new("docker.latest", "Uses the latest tag", Severity::Info, image.clone())
                .fix("Pin a version tag or digest so updates are deliberate."),
        );
    }
    if !public_ports.is_empty() {
        c.push(
            Check::new(
                "docker.public_ports",
                "Publishes ports on all interfaces",
                Severity::Info,
                public_ports.join(", "),
            )
            .fix("Bind to 127.0.0.1 if only a reverse proxy on this host needs it."),
        );
    }
    let env_names: Vec<String> = v["Config"]["Env"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(|e| e.as_str())
        .filter_map(|e| e.split_once('='))
        .filter(|(k, val)| {
            !val.is_empty()
                && SECRET_WORDS.iter().any(|w| k.to_ascii_uppercase().contains(w))
                && !k.to_ascii_uppercase().ends_with("_FILE")
        })
        .map(|(k, _)| k.to_string())
        .collect();
    if !env_names.is_empty() {
        c.push(
            Check::new(
                "docker.env_secrets",
                "Secrets in environment variables",
                Severity::Low,
                format!("{} (values not read)", env_names.join(", ")),
            )
            .fix("Use Docker secrets or *_FILE variables so secrets don't show in docker inspect."),
        );
    }
    if hc["RestartPolicy"]["Name"]
        .as_str()
        .map(|r| r.is_empty() || r == "no")
        .unwrap_or(true)
        && state == "running"
    {
        c.push(
            Check::new(
                "docker.no_restart",
                "No restart policy",
                Severity::Info,
                "It won't come back after a reboot or crash.",
            )
            .fix("Set restart: unless-stopped."),
        );
    }
    if v["Config"]["Healthcheck"].is_null() && v["State"]["Health"].is_null() {
        c.push(
            Check::new(
                "docker.no_health",
                "No health check",
                Severity::Info,
                "Docker can't tell if the service inside is working.",
            )
            .fix("Add a healthcheck."),
        );
    }
    if v["State"]["Health"]["Status"].as_str() == Some("unhealthy") {
        c.push(
            Check::new(
                "docker.unhealthy",
                "Container is unhealthy",
                Severity::Medium,
                "Its health check is failing.",
            )
            .fix("Check its logs with docker logs."),
        );
    }
    Container {
        name,
        image,
        state,
        ports,
        networks,
        compose_project,
        checks: c,
    }
}

pub fn analyze_docker(host: &str, out: &str) -> Res<DockerReport> {
    let sec = sections(out);
    let version = sec.get("version").map(|s| s.trim().to_string()).unwrap_or_default();
    if version.is_empty()
        || version.contains("permission denied")
        || version.contains("Cannot connect")
        || version.contains("not found")
    {
        return Err(if version.contains("permission denied") {
            "This user can't use Docker. Add it to the docker group or allow sudo docker without a password.".into()
        } else {
            format!(
                "Docker isn't available here{}",
                if version.is_empty() {
                    String::new()
                } else {
                    format!(": {version}")
                }
            )
        });
    }
    let list: Vec<serde_json::Value> = serde_json::from_str(
        sec.get("inspect")
            .map(|s| s.trim())
            .filter(|s| !s.is_empty())
            .unwrap_or("[]"),
    )
    .map_err(|e| format!("Can't read docker inspect: {e}"))?;
    let containers: Vec<Container> = list.iter().map(analyze_container).collect();
    let mut checks = vec![];
    let images = sec.get("images").and_then(|s| s.trim().parse().ok()).unwrap_or(0);
    let dangling = sec.get("dangling").and_then(|s| s.trim().parse().ok()).unwrap_or(0);
    if dangling > 5 {
        checks.push(
            Check::new(
                "docker.dangling",
                "Unused image layers",
                Severity::Info,
                format!("{dangling} dangling images."),
            )
            .fix("Free space with docker image prune."),
        );
    }
    if let Some(s) = sec.get("socket").filter(|s| s.contains("rw-rw-rw")) {
        checks.push(
            Check::new(
                "docker.socket_world",
                "Everyone can use the Docker socket",
                Severity::Critical,
                s.trim().to_string(),
            )
            .fix("chmod 660 /var/run/docker.sock and keep it owned by root:docker."),
        );
    }
    // Overall score: the worst findings across containers count.
    let all: Vec<Check> = containers
        .iter()
        .flat_map(|c| c.checks.clone())
        .chain(checks.clone())
        .collect();
    let (score, grade) = score(&all);
    Ok(DockerReport {
        host: host.into(),
        version,
        images,
        dangling,
        containers,
        score,
        grade,
        checks,
    })
}

pub async fn docker(t: Target) -> Res<DockerReport> {
    let host = match &t {
        Target::Ssh(c) => c.host.clone(),
        Target::Local => "This computer".into(),
    };
    let (out, _) = run_script(&t, DOCKER_SCRIPT).await?;
    analyze_docker(&host, &out)
}

#[cfg(test)]
mod tests;
