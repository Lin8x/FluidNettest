// End-to-end tests of the HTTP API against an in-memory database.

use crate::api::{self, App};
use crate::config::{Cidr, Config, Signup, UpdateMode};
use crate::db::Db;
use axum::body::Body;
use axum::extract::connect_info::MockConnectInfo;
use axum::http::{Request, StatusCode};
use axum::Router;
use http_body_util::BodyExt;
use serde_json::{json, Value};
use std::net::SocketAddr;
use tower::ServiceExt;

fn cfg() -> Config {
    Config {
        listen: "127.0.0.1:0".parse().unwrap(),
        data: "unused".into(),
        web: None,
        sync: true,
        signup: Signup::First,
        auth_header: Some("Remote-User".into()),
        trusted_proxies: vec![Cidr::parse("10.0.0.1").unwrap()],
        auth_per_minute: 0,
        api_per_minute: 0,
        max_body: 1 << 20,
        metrics_token: None,
        update: UpdateMode::Off,
        image: "ghcr.io/lin8x/fluidnettest:latest".into(),
        docker_socket: "/nonexistent".into(),
        watchtower_image: "nickfedor/watchtower:latest".into(),
        release_url: String::new(),
        agent: true,
        discovery: false,
        agent_all_users: false,
        agent_allow: vec![],
    }
}

fn server(c: Config, peer: &str) -> Router {
    let peer: SocketAddr = format!("{peer}:5000").parse().unwrap();
    api::router(App::new(c, Db::memory().unwrap())).layer(MockConnectInfo(peer))
}

async fn call(
    r: &Router,
    method: &str,
    path: &str,
    token: Option<&str>,
    body: Option<Value>,
    headers: &[(&str, &str)],
) -> (StatusCode, Value) {
    let mut b = Request::builder()
        .method(method)
        .uri(path)
        .header("content-type", "application/json");
    if let Some(t) = token {
        b = b.header("authorization", format!("Bearer {t}"));
    }
    for (k, v) in headers {
        b = b.header(*k, *v);
    }
    let req = b
        .body(body.map(|v| Body::from(v.to_string())).unwrap_or_else(Body::empty))
        .unwrap();
    let res = r.clone().oneshot(req).await.unwrap();
    let status = res.status();
    let bytes = res.into_body().collect().await.unwrap().to_bytes();
    (
        status,
        serde_json::from_slice(&bytes).unwrap_or(Value::String(String::from_utf8_lossy(&bytes).into())),
    )
}

fn op(id: &str, value: i64) -> Value {
    json!({ "id": id, "lab": "L", "entity": "device", "key": "R1", "field": "x", "value": value, "hlc": format!("{:015}-0000-A", value), "node": "A" })
}

#[tokio::test]
async fn accounts_devices_and_sync() {
    let r = server(cfg(), "192.0.2.7");
    let (s, info) = call(&r, "GET", "/api/v1/info", None, None, &[]).await;
    assert_eq!(s, StatusCode::OK);
    assert_eq!(info["signup"], true);

    // The first account becomes the admin; after that, sign-ups are closed.
    let (s, a) = call(
        &r,
        "POST",
        "/api/v1/auth/signup",
        None,
        Some(json!({"name":"dana","password":"correct horse","device":"Laptop"})),
        &[],
    )
    .await;
    assert_eq!(s, StatusCode::OK, "{a}");
    assert_eq!(a["user"]["admin"], true);
    let ta = a["token"].as_str().unwrap().to_string();
    let (s, _) = call(
        &r,
        "POST",
        "/api/v1/auth/signup",
        None,
        Some(json!({"name":"sam","password":"correct horse"})),
        &[],
    )
    .await;
    assert_eq!(s, StatusCode::FORBIDDEN);
    let (s, _) = call(
        &r,
        "POST",
        "/api/v1/auth/login",
        None,
        Some(json!({"name":"dana","password":"wrong one!"})),
        &[],
    )
    .await;
    assert_eq!(s, StatusCode::UNAUTHORIZED);
    let (s, b) = call(
        &r,
        "POST",
        "/api/v1/auth/login",
        None,
        Some(json!({"name":"dana","password":"correct horse","device":"Phone"})),
        &[],
    )
    .await;
    assert_eq!(s, StatusCode::OK);
    let tb = b["token"].as_str().unwrap().to_string();

    // Push is idempotent; pull pages through the log in order.
    let ops: Vec<Value> = (1..=5).map(|i| op(&format!("op{i}"), i)).collect();
    let (s, p) = call(
        &r,
        "POST",
        "/api/v1/sync/push",
        Some(&ta),
        Some(json!({ "ops": ops })),
        &[],
    )
    .await;
    assert_eq!((s, p["stored"].as_i64()), (StatusCode::OK, Some(5)));
    let (_, p) = call(
        &r,
        "POST",
        "/api/v1/sync/push",
        Some(&ta),
        Some(json!({ "ops": [op("op5", 5), op("op6", 6)] })),
        &[],
    )
    .await;
    assert_eq!(p["stored"], 1);
    let mut since = 0;
    let mut got = vec![];
    loop {
        let (s, page) = call(
            &r,
            "GET",
            &format!("/api/v1/sync/pull?since={since}&limit=4"),
            Some(&tb),
            None,
            &[],
        )
        .await;
        assert_eq!(s, StatusCode::OK);
        let ops = page["ops"].as_array().unwrap().clone();
        if ops.is_empty() {
            break;
        }
        got.extend(ops.iter().map(|o| o["id"].as_str().unwrap().to_string()));
        since = page["next"].as_i64().unwrap();
    }
    assert_eq!(got, ["op1", "op2", "op3", "op4", "op5", "op6"]);

    // Bad ops are refused as a whole.
    let (s, _) = call(
        &r,
        "POST",
        "/api/v1/sync/push",
        Some(&ta),
        Some(json!({ "ops": [{"id": "x"}] })),
        &[],
    )
    .await;
    assert_eq!(s, StatusCode::BAD_REQUEST);

    // Linked devices, and revoking one signs it out.
    let (_, d) = call(&r, "GET", "/api/v1/devices", Some(&ta), None, &[]).await;
    let list = d["devices"].as_array().unwrap();
    assert_eq!(list.len(), 2);
    let phone = list.iter().find(|x| x["name"] == "Phone").unwrap()["id"]
        .as_str()
        .unwrap()
        .to_string();
    assert_eq!(list.iter().find(|x| x["current"] == true).unwrap()["name"], "Laptop");
    let (s, _) = call(&r, "DELETE", &format!("/api/v1/devices/{phone}"), Some(&ta), None, &[]).await;
    assert_eq!(s, StatusCode::NO_CONTENT);
    let (s, _) = call(&r, "GET", "/api/v1/sync/pull", Some(&tb), None, &[]).await;
    assert_eq!(s, StatusCode::UNAUTHORIZED);
    let (s, _) = call(&r, "GET", "/api/v1/sync/pull", None, None, &[]).await;
    assert_eq!(s, StatusCode::UNAUTHORIZED);
}

#[tokio::test]
async fn single_sign_on_only_from_trusted_proxies() {
    let direct = server(cfg(), "192.0.2.7");
    let (s, _) = call(
        &direct,
        "POST",
        "/api/v1/auth/sso",
        None,
        None,
        &[("remote-user", "mallory")],
    )
    .await;
    assert_eq!(s, StatusCode::UNAUTHORIZED);

    let proxied = server(cfg(), "10.0.0.1");
    let (s, a) = call(
        &proxied,
        "POST",
        "/api/v1/auth/sso",
        None,
        Some(json!({"device":"Work PC"})),
        &[("remote-user", "alex")],
    )
    .await;
    assert_eq!(s, StatusCode::OK, "{a}");
    assert_eq!(a["user"]["name"], "alex");
    let t = a["token"].as_str().unwrap();
    let (s, me) = call(&proxied, "GET", "/api/v1/me", Some(t), None, &[]).await;
    assert_eq!((s, me["user"]["name"].as_str()), (StatusCode::OK, Some("alex")));
    // An SSO account has no password, so it can't sign in with one.
    let (s, e) = call(
        &proxied,
        "POST",
        "/api/v1/auth/login",
        None,
        Some(json!({"name":"alex","password":"anything at all"})),
        &[],
    )
    .await;
    assert_eq!(s, StatusCode::UNAUTHORIZED, "{e}");
}

#[tokio::test]
async fn rate_limits_health_and_metrics() {
    let mut c = cfg();
    c.auth_per_minute = 2;
    let r = server(c, "192.0.2.9");
    let creds = json!({"name":"x","password":"nope nope"});
    for _ in 0..2 {
        assert_eq!(
            call(&r, "POST", "/api/v1/auth/login", None, Some(creds.clone()), &[])
                .await
                .0,
            StatusCode::UNAUTHORIZED
        );
    }
    assert_eq!(
        call(&r, "POST", "/api/v1/auth/login", None, Some(creds), &[]).await.0,
        StatusCode::TOO_MANY_REQUESTS
    );
    // Other routes have their own limit.
    assert_eq!(call(&r, "GET", "/api/v1/info", None, None, &[]).await.0, StatusCode::OK);

    assert_eq!(call(&r, "GET", "/healthz", None, None, &[]).await.0, StatusCode::OK);
    assert_eq!(call(&r, "GET", "/readyz", None, None, &[]).await.0, StatusCode::OK);
    let (s, m) = call(&r, "GET", "/metrics", None, None, &[]).await;
    assert_eq!(s, StatusCode::OK);
    let m = m.as_str().unwrap();
    assert!(m.contains("fluidnettest_rate_limited_total 1"), "{m}");
    assert!(m.contains("fluidnettest_auth_failures_total 2"), "{m}");

    let (s, u) = call(&r, "GET", "/api/server/update", None, None, &[]).await;
    assert_eq!(s, StatusCode::OK);
    assert_eq!(
        (u["latest"].clone(), u["canUpdate"].clone()),
        (Value::Null, Value::Bool(false))
    );
    assert_eq!(
        call(&r, "POST", "/api/server/update", None, None, &[]).await.0,
        StatusCode::FORBIDDEN
    );
}

#[tokio::test]
async fn sync_can_be_turned_off_and_web_is_served() {
    let dir = tempfile::tempdir().unwrap();
    std::fs::write(dir.path().join("index.html"), "<title>FluidNettest</title>").unwrap();
    std::fs::create_dir(dir.path().join("assets")).unwrap();
    std::fs::write(dir.path().join("assets/app.js"), "1").unwrap();
    let mut c = cfg();
    c.sync = false;
    c.web = Some(dir.path().to_path_buf());
    let r = server(c, "192.0.2.1");
    assert_eq!(
        call(
            &r,
            "POST",
            "/api/v1/auth/signup",
            None,
            Some(json!({"name":"a","password":"12345678"})),
            &[]
        )
        .await
        .0,
        StatusCode::NOT_FOUND
    );
    let (s, page) = call(&r, "GET", "/labs/some/deep/link", None, None, &[]).await;
    assert_eq!(s, StatusCode::OK);
    assert!(page.as_str().unwrap().contains("FluidNettest"));
    let res = r
        .clone()
        .oneshot(Request::get("/assets/app.js").body(Body::empty()).unwrap())
        .await
        .unwrap();
    assert!(res.headers()["cache-control"].to_str().unwrap().contains("immutable"));
    assert!(res.headers().contains_key("content-security-policy"));
}

#[test]
fn forwarded_for_only_from_trusted_proxies() {
    let c = cfg();
    let mut h = axum::http::HeaderMap::new();
    h.insert("x-forwarded-for", "203.0.113.5, 10.0.0.1".parse().unwrap());
    assert_eq!(
        api::client_ip(&c, "10.0.0.1".parse().unwrap(), &h).to_string(),
        "203.0.113.5"
    );
    assert_eq!(
        api::client_ip(&c, "192.0.2.3".parse().unwrap(), &h).to_string(),
        "192.0.2.3"
    );
}

#[tokio::test]
async fn agent_runs_tools_for_admins_only_and_honours_the_allow_list() {
    let mut c = cfg();
    c.signup = Signup::Open;
    let r = server(c, "192.0.2.7");
    let (_, a) = call(
        &r,
        "POST",
        "/api/v1/auth/signup",
        None,
        Some(json!({"name":"admin","password":"correct horse"})),
        &[],
    )
    .await;
    let ta = a["token"].as_str().unwrap().to_string();
    let (_, b) = call(
        &r,
        "POST",
        "/api/v1/auth/signup",
        None,
        Some(json!({"name":"guest","password":"correct horse"})),
        &[],
    )
    .await;
    let tb = b["token"].as_str().unwrap().to_string();

    let (s, _) = call(
        &r,
        "POST",
        "/api/v1/agent/tools/subnet",
        None,
        Some(json!({"input":"10.0.0.0/30"})),
        &[],
    )
    .await;
    assert_eq!(s, StatusCode::UNAUTHORIZED);
    // Speed test: download a set size, upload and get the count back.
    let (s, body) = call(&r, "GET", "/api/v1/agent/speed/down?bytes=5000", Some(&ta), None, &[]).await;
    assert_eq!(s, StatusCode::OK);
    assert!(matches!(body, Value::String(_)));
    let (s, up) = call(
        &r,
        "POST",
        "/api/v1/agent/speed/up",
        Some(&ta),
        Some(json!("x".repeat(1000))),
        &[],
    )
    .await;
    assert_eq!(s, StatusCode::OK);
    assert_eq!(up["bytes"], 1002);
    let (s, _) = call(&r, "GET", "/api/v1/agent/speed/down", None, None, &[]).await;
    assert_eq!(s, StatusCode::UNAUTHORIZED);
    let (s, _) = call(
        &r,
        "POST",
        "/api/v1/agent/tools/subnet",
        Some(&tb),
        Some(json!({"input":"10.0.0.0/30"})),
        &[],
    )
    .await;
    assert_eq!(s, StatusCode::FORBIDDEN);
    let (s, v) = call(
        &r,
        "POST",
        "/api/v1/agent/tools/subnet",
        Some(&ta),
        Some(json!({"input":"10.0.0.0/30"})),
        &[],
    )
    .await;
    assert_eq!(s, StatusCode::OK, "{v}");
    assert_eq!(v["hosts"], "2");
    let (s, v) = call(&r, "GET", "/api/v1/agent", Some(&ta), None, &[]).await;
    assert_eq!(s, StatusCode::OK);
    assert!(v["tools"].as_array().unwrap().iter().any(|t| t["name"] == "ports"));
    let (s, _) = call(&r, "POST", "/api/v1/agent/tools/nope", Some(&ta), Some(json!({})), &[]).await;
    assert_eq!(s, StatusCode::NOT_FOUND);
    let (s, _) = call(
        &r,
        "POST",
        "/api/v1/agent/tools/audit_server",
        Some(&ta),
        Some(json!({"via":"local"})),
        &[],
    )
    .await;
    assert_eq!(s, StatusCode::BAD_REQUEST);

    // With an allow-list, targets outside it are refused before anything is sent.
    let mut c = cfg();
    c.signup = Signup::Open;
    c.agent_allow = vec![Cidr::parse("192.168.50.0/24").unwrap()];
    let r = server(c, "192.0.2.7");
    let (_, a) = call(
        &r,
        "POST",
        "/api/v1/auth/signup",
        None,
        Some(json!({"name":"admin","password":"correct horse"})),
        &[],
    )
    .await;
    let ta = a["token"].as_str().unwrap().to_string();
    let (s, v) = call(
        &r,
        "POST",
        "/api/v1/agent/tools/ports",
        Some(&ta),
        Some(json!({"targets":["127.0.0.1"],"ports":"22"})),
        &[],
    )
    .await;
    assert_eq!(s, StatusCode::FORBIDDEN, "{v}");

    // Turned off entirely.
    let mut c = cfg();
    c.agent = false;
    let r = server(c, "192.0.2.7");
    let (_, a) = call(
        &r,
        "POST",
        "/api/v1/auth/signup",
        None,
        Some(json!({"name":"admin","password":"correct horse"})),
        &[],
    )
    .await;
    let ta = a["token"].as_str().unwrap().to_string();
    let (s, _) = call(
        &r,
        "POST",
        "/api/v1/agent/tools/subnet",
        Some(&ta),
        Some(json!({"input":"10.0.0.0/30"})),
        &[],
    )
    .await;
    assert_eq!(s, StatusCode::NOT_FOUND);
}

fn current_code(secret: &str, offset: i64) -> String {
    let s = crate::totp::unbase32(secret).unwrap();
    format!(
        "{:06}",
        crate::totp::code_at(&s, crate::db::now() / crate::totp::STEP + offset)
    )
}

#[tokio::test]
async fn two_step_sign_in() {
    let r = server(cfg(), "192.0.2.8");
    let (_, a) = call(
        &r,
        "POST",
        "/api/v1/auth/signup",
        None,
        Some(json!({"name":"dana","password":"correct horse","device":"Laptop"})),
        &[],
    )
    .await;
    let t = a["token"].as_str().unwrap().to_string();
    let login = |code: &str| json!({"name":"dana","password":"correct horse","device":"Phone","code":code});

    let (s, st) = call(&r, "GET", "/api/v1/auth/2fa", Some(&t), None, &[]).await;
    assert_eq!((s, st["enabled"].clone()), (StatusCode::OK, json!(false)));
    let (s, setup) = call(&r, "POST", "/api/v1/auth/2fa/setup", Some(&t), None, &[]).await;
    assert_eq!(s, StatusCode::OK);
    let secret = setup["secret"].as_str().unwrap().to_string();
    assert!(setup["uri"]
        .as_str()
        .unwrap()
        .starts_with("otpauth://totp/FluidNettest:dana?secret="));
    // Not on until confirmed: logging in still needs only the password.
    let (s, _) = call(&r, "POST", "/api/v1/auth/login", None, Some(login("")), &[]).await;
    assert_eq!(s, StatusCode::OK);
    let (s, _) = call(
        &r,
        "POST",
        "/api/v1/auth/2fa/enable",
        Some(&t),
        Some(json!({"code":"000000"})),
        &[],
    )
    .await;
    assert_eq!(s, StatusCode::UNAUTHORIZED);
    let (s, en) = call(
        &r,
        "POST",
        "/api/v1/auth/2fa/enable",
        Some(&t),
        Some(json!({"code": current_code(&secret, 0)})),
        &[],
    )
    .await;
    assert_eq!(s, StatusCode::OK, "{en}");
    let codes: Vec<String> = en["recoveryCodes"]
        .as_array()
        .unwrap()
        .iter()
        .map(|c| c.as_str().unwrap().to_string())
        .collect();
    assert_eq!(codes.len(), 10);

    // Password alone now asks for a code; the right password with a wrong code fails.
    let (s, b) = call(&r, "POST", "/api/v1/auth/login", None, Some(login("")), &[]).await;
    assert_eq!((s, b["twofa"].clone()), (StatusCode::UNAUTHORIZED, json!(true)));
    let (s, b) = call(
        &r,
        "POST",
        "/api/v1/auth/login",
        None,
        Some(json!({"name":"dana","password":"wrong one!","code":"123456"})),
        &[],
    )
    .await;
    assert_eq!(s, StatusCode::UNAUTHORIZED);
    assert!(
        b.get("twofa").is_none(),
        "a wrong password mustn't reveal that 2FA is on"
    );
    // The code used to turn it on can't be used again; the next step's code (clock drift) works once.
    let (s, _) = call(
        &r,
        "POST",
        "/api/v1/auth/login",
        None,
        Some(login(&current_code(&secret, 0))),
        &[],
    )
    .await;
    assert_eq!(s, StatusCode::UNAUTHORIZED);
    let next = current_code(&secret, 1);
    let (s, _) = call(&r, "POST", "/api/v1/auth/login", None, Some(login(&next)), &[]).await;
    assert_eq!(s, StatusCode::OK);
    let (s, _) = call(&r, "POST", "/api/v1/auth/login", None, Some(login(&next)), &[]).await;
    assert_eq!(s, StatusCode::UNAUTHORIZED);
    // A recovery code works once, typed loosely.
    let loose = codes[0].to_lowercase().replace('-', " ");
    let (s, _) = call(&r, "POST", "/api/v1/auth/login", None, Some(login(&loose)), &[]).await;
    assert_eq!(s, StatusCode::OK);
    let (s, _) = call(&r, "POST", "/api/v1/auth/login", None, Some(login(&codes[0])), &[]).await;
    assert_eq!(s, StatusCode::UNAUTHORIZED);
    let (_, st) = call(&r, "GET", "/api/v1/auth/2fa", Some(&t), None, &[]).await;
    assert_eq!(st["recoveryCodesLeft"], 9);
    // Linked devices keep working with their own token, never asked for a code.
    let (s, _) = call(&r, "GET", "/api/v1/me", Some(&t), None, &[]).await;
    assert_eq!(s, StatusCode::OK);
    // Turning it off needs the password and a code.
    let (s, _) = call(
        &r,
        "POST",
        "/api/v1/auth/2fa/disable",
        Some(&t),
        Some(json!({"password":"correct horse","code":"111111"})),
        &[],
    )
    .await;
    assert_eq!(s, StatusCode::UNAUTHORIZED);
    let (s, _) = call(
        &r,
        "POST",
        "/api/v1/auth/2fa/disable",
        Some(&t),
        Some(json!({"password":"correct horse","code": codes[1]})),
        &[],
    )
    .await;
    assert_eq!(s, StatusCode::NO_CONTENT);
    let (s, _) = call(&r, "POST", "/api/v1/auth/login", None, Some(login("")), &[]).await;
    assert_eq!(s, StatusCode::OK);
}

#[tokio::test]
async fn pairing_codes_and_revoking() {
    let r = server(cfg(), "192.0.2.9");
    let (_, a) = call(
        &r,
        "POST",
        "/api/v1/auth/signup",
        None,
        Some(json!({"name":"dana","password":"correct horse","device":"Laptop"})),
        &[],
    )
    .await;
    let t = a["token"].as_str().unwrap().to_string();
    let (s, p) = call(&r, "POST", "/api/v1/pairing", Some(&t), None, &[]).await;
    assert_eq!(s, StatusCode::OK);
    let code = p["code"].as_str().unwrap().to_string();
    assert!(p["expires"].as_i64().unwrap() > crate::db::now() + 590);
    let (s, _) = call(
        &r,
        "POST",
        "/api/v1/auth/pair",
        None,
        Some(json!({"code":"AAAA-AAAA","device":"Phone"})),
        &[],
    )
    .await;
    assert_eq!(s, StatusCode::UNAUTHORIZED);
    let (s, ph) = call(
        &r,
        "POST",
        "/api/v1/auth/pair",
        None,
        Some(json!({"code": code.to_lowercase(), "device":"Phone"})),
        &[],
    )
    .await;
    assert_eq!(s, StatusCode::OK, "{ph}");
    assert_eq!(ph["user"]["name"], "dana");
    let tp = ph["token"].as_str().unwrap().to_string();
    // Once only.
    let (s, _) = call(
        &r,
        "POST",
        "/api/v1/auth/pair",
        None,
        Some(json!({"code": code, "device":"Tablet"})),
        &[],
    )
    .await;
    assert_eq!(s, StatusCode::UNAUTHORIZED);
    // Linking a second device never replaced the first.
    let (_, d) = call(&r, "GET", "/api/v1/devices", Some(&t), None, &[]).await;
    assert_eq!(d["devices"].as_array().unwrap().len(), 2);
    // Sign out all other devices: the phone is cut off at once, the laptop stays.
    let (s, n) = call(&r, "DELETE", "/api/v1/devices/others", Some(&t), None, &[]).await;
    assert_eq!((s, n["revoked"].clone()), (StatusCode::OK, json!(1)));
    let (s, _) = call(&r, "GET", "/api/v1/me", Some(&tp), None, &[]).await;
    assert_eq!(s, StatusCode::UNAUTHORIZED);
    let (s, _) = call(&r, "GET", "/api/v1/me", Some(&t), None, &[]).await;
    assert_eq!(s, StatusCode::OK);
}

#[tokio::test]
async fn agent_schedules_are_kept_per_account_and_answers_fetched_once() {
    let mut c = cfg();
    c.signup = Signup::Open;
    c.agent_all_users = true;
    let app = App::new(c, Db::memory().unwrap());
    let peer: SocketAddr = "192.0.2.7:5000".parse().unwrap();
    let r = api::router(app.clone()).layer(MockConnectInfo(peer));
    let mut tokens = vec![];
    for name in ["ann", "ben"] {
        let body = json!({"name": name, "password": "correct horse"});
        let (_, a) = call(&r, "POST", "/api/v1/auth/signup", None, Some(body), &[]).await;
        tokens.push(a["token"].as_str().unwrap().to_string());
    }
    let (ann, ben) = (Some(tokens[0].as_str()), Some(tokens[1].as_str()));
    let plan = |tool: &str| {
        json!({ "project": "p1", "offsets": [[0, 60]], "jobs": [{ "id": "cve", "mode": "daily",
            "at": "02:00", "calls": [{ "tool": tool, "args": { "services": [] } }, { "tool": "tls", "args": {} }] }] })
    };
    let (s, _) = call(&r, "PUT", "/api/v1/agent/jobs", None, Some(plan("vuln_match")), &[]).await;
    assert_eq!(s, StatusCode::UNAUTHORIZED);
    // Nothing that signs in to a device runs by itself.
    let (s, _) = call(&r, "PUT", "/api/v1/agent/jobs", ann, Some(plan("ssh_exec")), &[]).await;
    assert_eq!(s, StatusCode::BAD_REQUEST);
    let (s, _) = call(&r, "PUT", "/api/v1/agent/jobs", ann, Some(plan("vuln_match")), &[]).await;
    assert_eq!(s, StatusCode::OK);

    let (user, p) = app.db.plans().unwrap().remove(0);
    assert_eq!((user.name.as_str(), p.jobs[0].id.as_str()), ("ann", "cve"));
    let calls = crate::jobs::run(&app, &p.jobs[0]).await;
    assert!(calls[0]["result"]["matches"].is_array(), "{calls:?}");
    assert!(calls[1]["error"].is_string());
    let body = json!({ "ended": 2, "calls": calls }).to_string();
    app.db.job_done(user.id, "p1", "cve", 1000, &body).unwrap();
    assert_eq!(app.db.job_last(user.id, "p1", "cve").unwrap(), 1000);

    let (_, v) = call(&r, "GET", "/api/v1/agent/results", ann, None, &[]).await;
    let path = format!("/api/v1/agent/results/{}", v["results"][0]["seq"]);
    let (_, none) = call(&r, "GET", "/api/v1/agent/results", ben, None, &[]).await;
    assert_eq!(none["results"], json!([]));
    let (s, _) = call(&r, "GET", &path, ben, None, &[]).await;
    assert_eq!(s, StatusCode::NOT_FOUND);
    let (_, one) = call(&r, "GET", &path, ann, None, &[]).await;
    assert_eq!(one["calls"][0]["tool"], "vuln_match");
    call(&r, "DELETE", &path, ann, None, &[]).await;
    let (s, _) = call(&r, "GET", &path, ann, None, &[]).await;
    assert_eq!(s, StatusCode::NOT_FOUND);

    // A deleted project leaves nothing behind, not even a run that was still going.
    call(&r, "DELETE", "/api/v1/agent/jobs/p1", ann, None, &[]).await;
    assert!(app.db.plans().unwrap().is_empty());
    app.db.job_done(user.id, "p1", "cve", 2000, "{}").unwrap();
    assert!(app.db.job_results(user.id).unwrap().is_empty());
}
