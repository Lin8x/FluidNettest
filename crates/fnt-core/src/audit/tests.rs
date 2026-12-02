use super::*;

const UBUNTU: &str = r#"@@os
PRETTY_NAME="Ubuntu 24.04.1 LTS"
@@kernel
Linux 6.8.0-45-generic x86_64
@@uptime
864000.12 100.0
@@whoami
1000
@@apt
openssl/noble-security 3.0.13-0ubuntu3.4 amd64 [upgradable from: 3.0.13-0ubuntu3.1]
curl/noble-updates 8.5.0-2ubuntu10.5 amd64 [upgradable from: 8.5.0-2ubuntu10.4]
@@dnf
@@apk
@@reboot
yes
@@listen
tcp   LISTEN 0      4096         0.0.0.0:22        0.0.0.0:*    users:(("sshd",pid=812,fd=3))
tcp   LISTEN 0      511        127.0.0.1:3306      0.0.0.0:*
tcp   LISTEN 0      511          0.0.0.0:6379      0.0.0.0:*    users:(("redis-server",pid=9,fd=6))
udp   UNCONN 0      0               [::]:51820        [::]:*
@@sshd
PermitRootLogin yes
PasswordAuthentication yes
@@ufw
Status: inactive
@@nft
3
@@iptables
0
@@firewalld
@@uid0
root
toor
@@shells
root
dan
@@emptypw
@noaccess
@@nopasswd
@noaccess
@@autoupdate
unattended-upgrades disabled
apt-daily-upgrade.timer enabled
@@failed
nginx.service
@@running
ssh.service
redis-server.service
@@protect
fail2ban inactive
crowdsec inactive
@@ntp
yes
@@aslr
2
@@disk
/dev/sda1 100000 95000 5000 95% /
@@mem
3900 1200
@@docker
yes
@@end
"#;

#[test]
fn server_findings() {
    let r = analyze_server("box", "SHA256:x", UBUNTU);
    let ids: Vec<&str> = r.checks.iter().map(|c| c.id.as_str()).collect();
    assert_eq!(r.os, "Ubuntu 24.04.1 LTS");
    assert_eq!((r.updates, r.security_updates), (2, 1));
    for id in [
        "os.security_updates",
        "os.reboot",
        "ssh.root_login",
        "ssh.passwords",
        "fw.off",
        "acct.uid0",
        "svc.failed",
        "net.risky_port",
        "ssh.no_bruteforce",
        "disk.full",
    ] {
        assert!(ids.contains(&id), "missing {id} in {ids:?}");
    }
    assert!(ids.contains(&"os.autoupdate"));
    assert_eq!(r.listeners.len(), 4);
    let redis = r.listeners.iter().find(|l| l.port == 6379).unwrap();
    assert!(redis.exposed && redis.process == "redis-server");
    assert!(!r.listeners.iter().find(|l| l.port == 3306).unwrap().exposed);
    assert!(r.docker);
    assert!(r.uptime_days > 9.9);
    assert!(matches!(r.grade.as_str(), "D" | "F"));
}

#[test]
fn sections_split() {
    let s = sections("junk\n@@a\n1\n2\n@@b\n@@c\nx");
    assert_eq!(s["a"], "1\n2\n");
    assert_eq!(s["b"], "");
    assert_eq!(s["c"], "x\n");
}

#[test]
fn docker_findings() {
    let inspect = r#"[{"Name":"/web","Config":{"Image":"nginx","User":"","Env":["DB_PASSWORD=hunter2","PATH=/usr/bin","SECRET_FILE=/run/secrets/x"],"Labels":{"com.docker.compose.project":"site"},"Healthcheck":null},
      "State":{"Status":"running"},
      "HostConfig":{"Privileged":true,"NetworkMode":"bridge","CapAdd":["SYS_ADMIN"],"RestartPolicy":{"Name":"no"}},
      "Mounts":[{"Source":"/var/run/docker.sock","Destination":"/var/run/docker.sock","RW":true}],
      "NetworkSettings":{"Ports":{"80/tcp":[{"HostIp":"0.0.0.0","HostPort":"8080"}]},"Networks":{"site_default":{}}}}]"#;
    let out = format!("@@version\n27.3.1\n@@inspect\n{inspect}\n@@images\n4\n@@dangling\n0\n@@socket\nsrw-rw---- 1 root docker 0 /var/run/docker.sock\n@@end\n");
    let r = analyze_docker("box", &out).unwrap();
    let c = &r.containers[0];
    let ids: Vec<&str> = c.checks.iter().map(|c| c.id.as_str()).collect();
    for id in [
        "docker.privileged",
        "docker.socket",
        "docker.caps",
        "docker.root_user",
        "docker.latest",
        "docker.public_ports",
        "docker.env_secrets",
        "docker.no_restart",
        "docker.no_health",
    ] {
        assert!(ids.contains(&id), "missing {id} in {ids:?}");
    }
    let env = c.checks.iter().find(|c| c.id == "docker.env_secrets").unwrap();
    assert!(
        env.detail.contains("DB_PASSWORD") && !env.detail.contains("hunter2"),
        "secret values must never be reported"
    );
    assert_eq!(c.compose_project, "site");
    assert!(analyze_docker("box", "@@version\npermission denied while trying to connect\n@@end\n").is_err());
}
