// HTTP routes. The REST API is described in openapi.json (served at /api/openapi.json).

use crate::config::{Config, Signup, UpdateMode};
use crate::db::{self, Db, User};
use crate::ratelimit::Limiter;
use crate::update::{self, Checker};
use axum::body::Body;
use axum::extract::{ConnectInfo, DefaultBodyLimit, Path, Query, Request, State};
use axum::http::{header, HeaderMap, HeaderValue, Method, StatusCode};
use axum::middleware::{self, Next};
use axum::response::{IntoResponse, Response};
use axum::routing::{delete, get, post, put};
use axum::{Json, Router};
use serde::Deserialize;
use serde_json::{json, Value};
use std::net::{IpAddr, SocketAddr};
use std::sync::atomic::{AtomicU64, Ordering::Relaxed};
use std::sync::Arc;
use std::time::Instant;
use tower_http::compression::CompressionLayer;
use tower_http::cors::{Any, CorsLayer};
use tower_http::decompression::RequestDecompressionLayer;
use tower_http::services::{ServeDir, ServeFile};

pub const MAX_OPS_PER_PUSH: usize = 5000;
pub const MAX_PULL: i64 = 1000;

#[derive(Default)]
pub struct Metrics {
    pub requests: AtomicU64,
    pub rate_limited: AtomicU64,
    pub auth_failures: AtomicU64,
    pub ops_pushed: AtomicU64,
    pub ops_pulled: AtomicU64,
    pub tools_run: AtomicU64,
}

pub struct App {
    pub cfg: Config,
    pub db: Db,
    auth_limit: Limiter,
    api_limit: Limiter,
    updates: Checker,
    pub metrics: Metrics,
    started: Instant,
}

pub type Shared = Arc<App>;

impl App {
    pub fn new(cfg: Config, db: Db) -> Shared {
        Arc::new(App {
            auth_limit: Limiter::new(cfg.auth_per_minute),
            api_limit: Limiter::new(cfg.api_per_minute),
            cfg,
            db,
            updates: Checker::default(),
            metrics: Metrics::default(),
            started: Instant::now(),
        })
    }
}

pub struct ApiError(StatusCode, pub String);

/// Sent when the password was right and the account also needs a two-step code.
const TWOFA_NEEDED: &str = "Enter the 6-digit code from your authenticator app, or a recovery code.";

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        if self.1 == TWOFA_NEEDED {
            return (self.0, Json(json!({ "error": self.1, "twofa": true }))).into_response();
        }
        (self.0, Json(json!({ "error": self.1 }))).into_response()
    }
}

impl From<db::Error> for ApiError {
    fn from(e: db::Error) -> Self {
        let code = match e {
            db::Error::Exists => StatusCode::CONFLICT,
            db::Error::NotFound => StatusCode::NOT_FOUND,
            db::Error::BadPassword | db::Error::BadCode => StatusCode::UNAUTHORIZED,
            db::Error::Invalid(_) => StatusCode::BAD_REQUEST,
            db::Error::Sql(_) => {
                eprintln!(
                    "{{\"level\":\"error\",\"msg\":\"{}\"}}",
                    e.to_string().replace('"', "'")
                );
                return ApiError(StatusCode::INTERNAL_SERVER_ERROR, "server error".into());
            }
        };
        ApiError(code, e.to_string())
    }
}

fn err(code: StatusCode, msg: &str) -> ApiError {
    ApiError(code, msg.into())
}

type ApiResult<T> = Result<T, ApiError>;

async fn blocking<T: Send + 'static>(f: impl FnOnce() -> db::Result<T> + Send + 'static) -> ApiResult<T> {
    tokio::task::spawn_blocking(f)
        .await
        .map_err(|_| err(StatusCode::INTERNAL_SERVER_ERROR, "server error"))?
        .map_err(Into::into)
}

/// The client's address: the peer, or the first untrusted address in X-Forwarded-For when the
/// peer is a trusted proxy.
pub fn client_ip(cfg: &Config, peer: IpAddr, h: &HeaderMap) -> IpAddr {
    if !cfg.trusted(peer) {
        return peer;
    }
    let xff = h.get("x-forwarded-for").and_then(|v| v.to_str().ok()).unwrap_or("");
    for part in xff.rsplit(',') {
        match part.trim().parse::<IpAddr>() {
            Ok(ip) if cfg.trusted(ip) => continue,
            Ok(ip) => return ip,
            Err(_) => break,
        }
    }
    peer
}

struct Caller {
    user: User,
    device: String,
}

/// Who is calling: a device token, or the SSO header from a trusted proxy.
async fn caller(app: &App, peer: IpAddr, h: &HeaderMap) -> ApiResult<Caller> {
    if let Some(t) = h
        .get(header::AUTHORIZATION)
        .and_then(|v| v.to_str().ok())
        .and_then(|v| v.strip_prefix("Bearer "))
    {
        let (db, t) = (app.db.clone(), t.trim().to_string());
        if let Some((user, device)) = blocking(move || db.authenticate(&t)).await? {
            return Ok(Caller { user, device });
        }
        app.metrics.auth_failures.fetch_add(1, Relaxed);
        return Err(err(
            StatusCode::UNAUTHORIZED,
            "this device was signed out; sign in again",
        ));
    }
    if let Some(user) = sso_user(app, peer, h).await? {
        return Ok(Caller {
            user,
            device: String::new(),
        });
    }
    Err(err(StatusCode::UNAUTHORIZED, "sign in first"))
}

async fn sso_user(app: &App, peer: IpAddr, h: &HeaderMap) -> ApiResult<Option<User>> {
    let Some(name_header) = &app.cfg.auth_header else {
        return Ok(None);
    };
    if !app.cfg.trusted(peer) {
        return Ok(None);
    }
    let Some(name) = h
        .get(name_header.as_str())
        .and_then(|v| v.to_str().ok())
        .map(str::trim)
        .filter(|n| !n.is_empty())
    else {
        return Ok(None);
    };
    let (db, name) = (app.db.clone(), name.to_string());
    let user = blocking(move || match db.user_by_name(&name)? {
        Some(u) => Ok(u),
        None => {
            let first = db.user_count()? == 0;
            match db.add_user(&name, None, first) {
                Err(db::Error::Exists) => db.user_by_name(&name)?.ok_or(db::Error::NotFound),
                r => r,
            }
        }
    })
    .await?;
    Ok(Some(user))
}

pub fn router(app: Shared) -> Router {
    let api = Router::new()
        .route("/info", get(info))
        .route("/auth/signup", post(signup))
        .route("/auth/login", post(login))
        .route("/auth/sso", post(sso))
        .route("/auth/logout", post(logout))
        .route("/auth/pair", post(pair))
        .route("/auth/2fa", get(twofa_status))
        .route("/auth/2fa/setup", post(twofa_setup))
        .route("/auth/2fa/enable", post(twofa_enable))
        .route("/auth/2fa/disable", post(twofa_disable))
        .route("/auth/2fa/recovery", post(twofa_recovery))
        .route("/pairing", post(pairing_create))
        .route("/devices/others", delete(revoke_others))
        .route("/me", get(me))
        .route("/devices", get(devices))
        .route("/devices/{id}", delete(revoke).patch(rename))
        .route("/sync/push", post(push))
        .route("/sync/pull", get(pull))
        .route("/agent", get(agent_info))
        .route("/agent/tools/{name}", post(agent_tool))
        .route("/agent/jobs", put(set_jobs))
        .route("/agent/jobs/{project}", delete(drop_jobs))
        .route("/agent/results", get(job_results))
        .route("/agent/results/{seq}", get(job_result).delete(drop_job_result))
        .route("/agent/speed/down", get(speed_down))
        .route(
            "/agent/speed/up",
            post(speed_up).layer(DefaultBodyLimit::max(SPEED_MAX)),
        )
        .layer(DefaultBodyLimit::max(app.cfg.max_body))
        .layer(RequestDecompressionLayer::new())
        .layer(
            // Tokens go in the Authorization header, never cookies, so any origin may call the
            // API (the desktop and mobile apps run on their own origins).
            CorsLayer::new()
                .allow_origin(Any)
                .allow_methods([Method::GET, Method::POST, Method::PUT, Method::PATCH, Method::DELETE])
                .allow_headers([header::AUTHORIZATION, header::CONTENT_TYPE, header::CONTENT_ENCODING]),
        );

    let web: Router<Shared> = match &app.cfg.web {
        Some(dir) => {
            Router::new().fallback_service(ServeDir::new(dir).fallback(ServeFile::new(dir.join("index.html"))))
        }
        None => Router::new().fallback(|| async {
            (
                StatusCode::NOT_FOUND,
                "This server doesn't include the web app. Set FNT_WEB_DIR.\n",
            )
        }),
    };

    Router::new()
        .route("/healthz", get(|| async { "ok\n" }))
        .route("/readyz", get(readyz))
        .route("/metrics", get(metrics))
        .route(
            "/api/openapi.json",
            get(|| async {
                (
                    [(header::CONTENT_TYPE, "application/json")],
                    include_str!("../openapi.json"),
                )
            }),
        )
        .route("/api/server/update", get(update_status).post(update_start))
        .nest("/api/v1", api)
        .merge(web)
        .layer(middleware::from_fn_with_state(app.clone(), guard))
        .layer(CompressionLayer::new())
        .with_state(app)
}

/// Rate limits, security headers and cache headers for every request.
async fn guard(
    State(app): State<Shared>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    req: Request,
    next: Next,
) -> Response {
    app.metrics.requests.fetch_add(1, Relaxed);
    let path = req.uri().path().to_string();
    let ip = client_ip(&app.cfg, peer.ip(), req.headers());
    if path.starts_with("/api/") && req.method() != Method::OPTIONS {
        let limiter = if path.starts_with("/api/v1/auth/") {
            &app.auth_limit
        } else {
            &app.api_limit
        };
        if !limiter.allow(ip) {
            app.metrics.rate_limited.fetch_add(1, Relaxed);
            let mut r = err(
                StatusCode::TOO_MANY_REQUESTS,
                "too many requests; try again in a minute",
            )
            .into_response();
            r.headers_mut()
                .insert(header::RETRY_AFTER, HeaderValue::from_static("60"));
            return r;
        }
    }
    let mut res = next.run(req).await;
    let h = res.headers_mut();
    h.insert("x-content-type-options", HeaderValue::from_static("nosniff"));
    h.insert("referrer-policy", HeaderValue::from_static("no-referrer"));
    if !path.starts_with("/api/") {
        h.insert(
            "content-security-policy",
            HeaderValue::from_static(
                "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self' https: http:; worker-src 'self'",
            ),
        );
        let cache = if path.starts_with("/assets/") {
            "public, max-age=31536000, immutable"
        } else {
            "no-cache"
        };
        h.insert(header::CACHE_CONTROL, HeaderValue::from_static(cache));
    } else {
        h.insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
    }
    res
}

async fn readyz(State(app): State<Shared>) -> Response {
    let db = app.db.clone();
    let ok = tokio::task::spawn_blocking(move || db.ready()).await.unwrap_or(false);
    if ok {
        (StatusCode::OK, "ready\n").into_response()
    } else {
        (StatusCode::SERVICE_UNAVAILABLE, "database unavailable\n").into_response()
    }
}

async fn metrics(State(app): State<Shared>, h: HeaderMap) -> ApiResult<Response> {
    if let Some(t) = &app.cfg.metrics_token {
        let given = h
            .get(header::AUTHORIZATION)
            .and_then(|v| v.to_str().ok())
            .and_then(|v| v.strip_prefix("Bearer "));
        if given != Some(t.as_str()) {
            return Err(err(StatusCode::UNAUTHORIZED, "metrics need FNT_METRICS_TOKEN"));
        }
    }
    let db = app.db.clone();
    let (users, devices, ops) = blocking(move || db.stats()).await?;
    let m = &app.metrics;
    let body = format!(
        "# HELP fluidnettest_info Server version.\n# TYPE fluidnettest_info gauge\nfluidnettest_info{{version=\"{}\"}} 1\n\
         # TYPE fluidnettest_uptime_seconds gauge\nfluidnettest_uptime_seconds {}\n\
         # TYPE fluidnettest_http_requests_total counter\nfluidnettest_http_requests_total {}\n\
         # TYPE fluidnettest_rate_limited_total counter\nfluidnettest_rate_limited_total {}\n\
         # TYPE fluidnettest_auth_failures_total counter\nfluidnettest_auth_failures_total {}\n\
         # TYPE fluidnettest_ops_pushed_total counter\nfluidnettest_ops_pushed_total {}\n\
         # TYPE fluidnettest_ops_pulled_total counter\nfluidnettest_ops_pulled_total {}\n\
         # TYPE fluidnettest_agent_tools_total counter\nfluidnettest_agent_tools_total {}\n\
         # TYPE fluidnettest_users gauge\nfluidnettest_users {users}\n\
         # TYPE fluidnettest_devices gauge\nfluidnettest_devices {devices}\n\
         # TYPE fluidnettest_ops_stored gauge\nfluidnettest_ops_stored {ops}\n",
        update::VERSION,
        app.started.elapsed().as_secs(),
        m.requests.load(Relaxed),
        m.rate_limited.load(Relaxed),
        m.auth_failures.load(Relaxed),
        m.ops_pushed.load(Relaxed),
        m.ops_pulled.load(Relaxed),
        m.tools_run.load(Relaxed),
    );
    Ok(([(header::CONTENT_TYPE, "text/plain; version=0.0.4")], body).into_response())
}

fn sync_on(app: &App) -> ApiResult<()> {
    if app.cfg.sync {
        Ok(())
    } else {
        Err(err(StatusCode::NOT_FOUND, "sync is turned off on this server"))
    }
}

async fn info(State(app): State<Shared>) -> ApiResult<Json<Value>> {
    let db = app.db.clone();
    let users = blocking(move || db.user_count()).await?;
    let signup = match app.cfg.signup {
        Signup::Open => true,
        Signup::First => users == 0,
        Signup::Closed => false,
    };
    Ok(Json(json!({
        "name": "FluidNettest",
        "version": update::VERSION,
        "sync": app.cfg.sync,
        "signup": signup && app.cfg.sync,
        "sso": app.cfg.auth_header.is_some(),
        "api": 1,
        "agent": app.cfg.agent,
    })))
}

// ------------------------------------------------------------------ Agent

/// Who may run tools on this server: admins, or every user with FNT_AGENT_USERS=all.
async fn agent_caller(app: &App, peer: IpAddr, h: &HeaderMap) -> ApiResult<Caller> {
    if !app.cfg.agent {
        return Err(err(
            StatusCode::NOT_FOUND,
            "the Agent is turned off on this server (FNT_AGENT=false)",
        ));
    }
    let c = caller(app, peer, h).await?;
    if !c.user.admin && !app.cfg.agent_all_users {
        return Err(err(StatusCode::FORBIDDEN, "only admins can run tools on this server"));
    }
    Ok(c)
}

/// The most one speed-test request moves either way.
const SPEED_MAX: usize = 32 << 20;

#[derive(Deserialize)]
struct SpeedQ {
    #[serde(default)]
    bytes: Option<usize>,
}

/// Bytes that don't compress, so the test measures the link and not the compressor.
fn noise(n: usize) -> Vec<u8> {
    static BLOCK: std::sync::OnceLock<Vec<u8>> = std::sync::OnceLock::new();
    let block = BLOCK.get_or_init(|| {
        let mut x: u64 = 0x9E37_79B9_7F4A_7C15;
        (0..1 << 20)
            .map(|_| {
                x ^= x << 13;
                x ^= x >> 7;
                x ^= x << 17;
                x as u8
            })
            .collect()
    });
    block.iter().copied().cycle().take(n).collect()
}

/// Speed test, download: sends `bytes` (up to 32 MiB) for the app to time.
async fn speed_down(
    State(app): State<Shared>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    h: HeaderMap,
    Query(q): Query<SpeedQ>,
) -> ApiResult<Response> {
    agent_caller(&app, peer.ip(), &h).await?;
    let n = q.bytes.unwrap_or(4 << 20).clamp(1, SPEED_MAX);
    Ok((
        [
            (header::CONTENT_TYPE, "application/octet-stream"),
            (header::CACHE_CONTROL, "no-store"),
        ],
        Body::from(noise(n)),
    )
        .into_response())
}

/// Speed test, upload: takes up to 32 MiB and says how much arrived and how long it took.
async fn speed_up(
    State(app): State<Shared>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    h: HeaderMap,
    body: Body,
) -> ApiResult<Json<Value>> {
    agent_caller(&app, peer.ip(), &h).await?;
    let start = Instant::now();
    let got = axum::body::to_bytes(body, SPEED_MAX)
        .await
        .map_err(|_| err(StatusCode::PAYLOAD_TOO_LARGE, "send at most 32 MiB per request"))?;
    Ok(Json(
        json!({ "bytes": got.len(), "ms": start.elapsed().as_millis() as u64 }),
    ))
}

async fn agent_info(
    State(app): State<Shared>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    h: HeaderMap,
) -> ApiResult<Json<Value>> {
    agent_caller(&app, peer.ip(), &h).await?;
    let tools: Vec<Value> = fnt_core::tools::TOOLS
        .iter()
        .map(|t| json!({ "name": t.name, "active": t.active, "ssh": t.ssh }))
        .collect();
    Ok(Json(json!({
        "version": update::VERSION,
        "tools": tools,
        "networks": fnt_core::discover::local_networks(),
        "allow": app.cfg.agent_allow.iter().map(|c| c.to_string()).collect::<Vec<_>>(),
    })))
}

/// The targets of a tool call. Refuses the ones outside FNT_AGENT_ALLOW.
pub async fn check_targets(app: &App, name: &str, args: &Value) -> ApiResult<Vec<String>> {
    let targets = fnt_core::tools::targets_of(name, args);
    let active = fnt_core::tools::TOOLS.iter().any(|t| t.name == name && t.active);
    if active && !app.cfg.agent_allow.is_empty() {
        let scope = fnt_core::scope::Scope {
            include: app.cfg.agent_allow.iter().map(|c| c.to_string()).collect(),
            exclude: vec![],
        };
        for t in &targets {
            // Names are resolved first so a host name can't slip past an address allow-list.
            let host = fnt_core::scope::host_of(t);
            let ip = fnt_core::ports::resolve(&host)
                .await
                .map_err(|e| err(StatusCode::BAD_REQUEST, &e))?;
            if !scope.allows(&ip.to_string()) {
                return Err(err(
                    StatusCode::FORBIDDEN,
                    &format!("{t} is outside this Agent's allowed networks (FNT_AGENT_ALLOW)"),
                ));
            }
        }
    }
    Ok(targets)
}

/// Replaces what the Agent runs by itself for one project. See jobs.rs.
async fn set_jobs(
    State(app): State<Shared>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    h: HeaderMap,
    Json(plan): Json<crate::jobs::Plan>,
) -> ApiResult<Json<Value>> {
    let c = agent_caller(&app, peer.ip(), &h).await?;
    plan.check().map_err(|e| err(StatusCode::BAD_REQUEST, &e))?;
    let body = serde_json::to_string(&plan).map_err(|e| err(StatusCode::BAD_REQUEST, &e.to_string()))?;
    let db = app.db.clone();
    blocking(move || db.set_plan(c.user.id, &plan.project, &body)).await?;
    Ok(Json(json!({ "ok": true })))
}

async fn drop_jobs(
    State(app): State<Shared>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    Path(project): Path<String>,
    h: HeaderMap,
) -> ApiResult<Json<Value>> {
    let c = agent_caller(&app, peer.ip(), &h).await?;
    let db = app.db.clone();
    blocking(move || db.drop_plan(c.user.id, &project)).await?;
    Ok(Json(json!({ "ok": true })))
}

async fn job_results(
    State(app): State<Shared>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    h: HeaderMap,
) -> ApiResult<Json<Value>> {
    let c = agent_caller(&app, peer.ip(), &h).await?;
    let db = app.db.clone();
    let list: Vec<Value> = blocking(move || db.job_results(c.user.id))
        .await?
        .into_iter()
        .map(|(seq, project, job, at)| json!({ "seq": seq, "project": project, "job": job, "at": at }))
        .collect();
    Ok(Json(json!({ "results": list })))
}

async fn job_result(
    State(app): State<Shared>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    Path(seq): Path<i64>,
    h: HeaderMap,
) -> ApiResult<Response> {
    let c = agent_caller(&app, peer.ip(), &h).await?;
    let db = app.db.clone();
    let body = blocking(move || db.job_result(c.user.id, seq)).await?;
    Ok(([(header::CONTENT_TYPE, "application/json")], body).into_response())
}

/// The app has it now, so the server forgets it.
async fn drop_job_result(
    State(app): State<Shared>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    Path(seq): Path<i64>,
    h: HeaderMap,
) -> ApiResult<Json<Value>> {
    let c = agent_caller(&app, peer.ip(), &h).await?;
    let db = app.db.clone();
    blocking(move || db.drop_job_result(c.user.id, seq)).await?;
    Ok(Json(json!({ "ok": true })))
}

async fn agent_tool(
    State(app): State<Shared>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    Path(name): Path<String>,
    h: HeaderMap,
    Json(args): Json<Value>,
) -> ApiResult<Json<Value>> {
    let c = agent_caller(&app, peer.ip(), &h).await?;
    let tool = fnt_core::tools::TOOLS
        .iter()
        .find(|t| t.name == name)
        .ok_or_else(|| err(StatusCode::NOT_FOUND, "no such tool"))?;
    // "This computer" audits would audit the container, which isn't useful and isn't allowed.
    if args.get("via").and_then(|v| v.as_str()) == Some("local") {
        return Err(err(
            StatusCode::BAD_REQUEST,
            "audit a server over SSH; the Agent can't audit itself",
        ));
    }
    let targets = check_targets(&app, tool.name, &args).await?;
    // Polling a capture happens every second; only the rest is worth a log line.
    if name != "capture_poll" {
        crate::log(
            "info",
            &format!(
                "agent tool {name} by {} targets [{}]",
                c.user.name,
                targets
                    .iter()
                    .take(20)
                    .map(|t| fnt_core::scope::host_of(t))
                    .collect::<Vec<_>>()
                    .join(", ")
            ),
        );
    }
    app.metrics.tools_run.fetch_add(1, Relaxed);
    fnt_core::tools::call(&name, args)
        .await
        .map(Json)
        .map_err(|e| err(StatusCode::UNPROCESSABLE_ENTITY, &e))
}

#[derive(Deserialize)]
struct Credentials {
    name: String,
    password: String,
    #[serde(default)]
    device: String,
    /// The two-step code, when the account has two-step sign-in on.
    #[serde(default)]
    code: String,
}

fn session(user: &User, id: String, token: String) -> Json<Value> {
    Json(json!({ "token": token, "device": id, "user": user }))
}

async fn signup(State(app): State<Shared>, Json(c): Json<Credentials>) -> ApiResult<Json<Value>> {
    sync_on(&app)?;
    let db = app.db.clone();
    let policy = app.cfg.signup;
    let (user, id, token) = blocking(move || {
        let first = db.user_count()? == 0;
        let allowed = match policy {
            Signup::Open => true,
            Signup::First => first,
            Signup::Closed => false,
        };
        if !allowed {
            return Err(db::Error::Invalid(
                "sign-ups are closed on this server; ask its admin for an account".into(),
            ));
        }
        let user = db.add_user(&c.name, Some(&c.password), first)?;
        let (id, token) = db.add_device(user.id, &c.device)?;
        Ok((user, id, token))
    })
    .await
    .map_err(|e| {
        if e.1.contains("closed") {
            ApiError(StatusCode::FORBIDDEN, e.1)
        } else {
            e
        }
    })?;
    Ok(session(&user, id, token))
}

async fn login(State(app): State<Shared>, Json(c): Json<Credentials>) -> ApiResult<Json<Value>> {
    sync_on(&app)?;
    let db = app.db.clone();
    let r = blocking(move || {
        let user = db.check_password(&c.name, &c.password)?;
        if db.totp_on(user.id)? {
            if c.code.trim().is_empty() {
                return Ok(Err(()));
            }
            db.totp_verify(user.id, &c.code)?;
        }
        let (id, token) = db.add_device(user.id, &c.device)?;
        Ok(Ok((user, id, token)))
    })
    .await;
    if !matches!(r, Ok(Ok(_))) {
        app.metrics.auth_failures.fetch_add(1, Relaxed);
    }
    let (user, id, token) = r?.map_err(|_| err(StatusCode::UNAUTHORIZED, TWOFA_NEEDED))?;
    Ok(session(&user, id, token))
}

#[derive(Deserialize, Default)]
struct CodeBody {
    #[serde(default)]
    code: String,
    #[serde(default)]
    password: String,
    #[serde(default)]
    device: String,
}

/// Two-step sign-in status for the signed-in account.
async fn twofa_status(
    State(app): State<Shared>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    h: HeaderMap,
) -> ApiResult<Json<Value>> {
    let c = caller(&app, peer.ip(), &h).await?;
    let db = app.db.clone();
    let (on, left) = blocking(move || Ok((db.totp_on(c.user.id)?, db.recovery_codes_left(c.user.id)?))).await?;
    Ok(Json(json!({ "enabled": on, "recoveryCodesLeft": left })))
}

/// Starts setup: a new secret to scan or type into an authenticator app.
async fn twofa_setup(
    State(app): State<Shared>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    h: HeaderMap,
) -> ApiResult<Json<Value>> {
    let c = caller(&app, peer.ip(), &h).await?;
    let (db, uid, name) = (app.db.clone(), c.user.id, c.user.name.clone());
    if blocking({
        let db = db.clone();
        move || db.totp_on(uid)
    })
    .await?
    {
        return Err(err(
            StatusCode::CONFLICT,
            "two-step sign-in is already on; turn it off first",
        ));
    }
    let secret = blocking(move || db.totp_begin(uid)).await?;
    let uri = crate::totp::uri(&secret, &name, "FluidNettest");
    Ok(Json(json!({ "secret": secret, "uri": uri })))
}

/// Confirms setup with a code; returns the 10 recovery codes, shown once.
async fn twofa_enable(
    State(app): State<Shared>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    h: HeaderMap,
    Json(b): Json<CodeBody>,
) -> ApiResult<Json<Value>> {
    let c = caller(&app, peer.ip(), &h).await?;
    let db = app.db.clone();
    let codes = blocking(move || db.totp_enable(c.user.id, &b.code)).await?;
    Ok(Json(json!({ "recoveryCodes": codes })))
}

/// Re-checks the password and a current code (for turning it off or new recovery codes).
async fn twofa_reauth(app: &App, c: &Caller, b: &CodeBody) -> ApiResult<()> {
    let (db, name, uid, pw, code) = (
        app.db.clone(),
        c.user.name.clone(),
        c.user.id,
        b.password.clone(),
        b.code.clone(),
    );
    blocking(move || {
        db.check_password(&name, &pw)?;
        db.totp_verify(uid, &code)
    })
    .await
}

async fn twofa_disable(
    State(app): State<Shared>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    h: HeaderMap,
    Json(b): Json<CodeBody>,
) -> ApiResult<StatusCode> {
    let c = caller(&app, peer.ip(), &h).await?;
    twofa_reauth(&app, &c, &b).await?;
    let db = app.db.clone();
    blocking(move || db.totp_disable(c.user.id)).await?;
    Ok(StatusCode::NO_CONTENT)
}

async fn twofa_recovery(
    State(app): State<Shared>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    h: HeaderMap,
    Json(b): Json<CodeBody>,
) -> ApiResult<Json<Value>> {
    let c = caller(&app, peer.ip(), &h).await?;
    twofa_reauth(&app, &c, &b).await?;
    let db = app.db.clone();
    let codes = blocking(move || db.new_recovery_codes(c.user.id)).await?;
    Ok(Json(json!({ "recoveryCodes": codes })))
}

/// A one-time pairing code for linking another device to this account (10 minutes, once).
async fn pairing_create(
    State(app): State<Shared>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    h: HeaderMap,
) -> ApiResult<Json<Value>> {
    sync_on(&app)?;
    let c = caller(&app, peer.ip(), &h).await?;
    let db = app.db.clone();
    let (code, expires) = blocking(move || db.pairing_create(c.user.id)).await?;
    Ok(Json(json!({ "code": code, "expires": expires })))
}

/// Links a device with a pairing code. Linked devices then use their own token, never a 2FA code.
async fn pair(State(app): State<Shared>, Json(b): Json<CodeBody>) -> ApiResult<Json<Value>> {
    sync_on(&app)?;
    let db = app.db.clone();
    let r = blocking(move || {
        let user = db.pairing_redeem(&b.code)?;
        let (id, token) = db.add_device(user.id, &b.device)?;
        Ok((user, id, token))
    })
    .await;
    if r.is_err() {
        app.metrics.auth_failures.fetch_add(1, Relaxed);
    }
    let (user, id, token) = r?;
    Ok(session(&user, id, token))
}

/// Signs out every other device of this account.
async fn revoke_others(
    State(app): State<Shared>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    h: HeaderMap,
) -> ApiResult<Json<Value>> {
    let c = caller(&app, peer.ip(), &h).await?;
    let db = app.db.clone();
    let n = blocking(move || db.revoke_others(c.user.id, &c.device)).await?;
    Ok(Json(json!({ "revoked": n })))
}

#[derive(Deserialize, Default)]
struct DeviceName {
    #[serde(default)]
    device: String,
    #[serde(default)]
    name: String,
}

/// Turns an SSO session (the trusted proxy's header) into a device token for the apps.
async fn sso(
    State(app): State<Shared>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    h: HeaderMap,
    body: axum::body::Bytes,
) -> ApiResult<Json<Value>> {
    sync_on(&app)?;
    let user = sso_user(&app, peer.ip(), &h).await?.ok_or(err(
        StatusCode::UNAUTHORIZED,
        "single sign-on isn't set up, or the proxy didn't send the user",
    ))?;
    let device = serde_json::from_slice::<DeviceName>(&body)
        .map(|b| b.device)
        .unwrap_or_default();
    let (db, uid) = (app.db.clone(), user.id);
    let (id, token) = blocking(move || db.add_device(uid, &device)).await?;
    Ok(session(&user, id, token))
}

async fn logout(
    State(app): State<Shared>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    h: HeaderMap,
) -> ApiResult<StatusCode> {
    let c = caller(&app, peer.ip(), &h).await?;
    if !c.device.is_empty() {
        let db = app.db.clone();
        blocking(move || db.revoke_device(c.user.id, &c.device)).await?;
    }
    Ok(StatusCode::NO_CONTENT)
}

async fn me(
    State(app): State<Shared>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    h: HeaderMap,
) -> ApiResult<Json<Value>> {
    let c = caller(&app, peer.ip(), &h).await?;
    Ok(Json(json!({ "user": c.user, "device": c.device })))
}

async fn devices(
    State(app): State<Shared>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    h: HeaderMap,
) -> ApiResult<Json<Value>> {
    let c = caller(&app, peer.ip(), &h).await?;
    let db = app.db.clone();
    let list = blocking(move || db.devices(c.user.id, &c.device)).await?;
    Ok(Json(json!({ "devices": list })))
}

async fn revoke(
    State(app): State<Shared>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    h: HeaderMap,
    Path(id): Path<String>,
) -> ApiResult<StatusCode> {
    let c = caller(&app, peer.ip(), &h).await?;
    let db = app.db.clone();
    blocking(move || db.revoke_device(c.user.id, &id)).await?;
    Ok(StatusCode::NO_CONTENT)
}

async fn rename(
    State(app): State<Shared>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    h: HeaderMap,
    Path(id): Path<String>,
    Json(b): Json<DeviceName>,
) -> ApiResult<StatusCode> {
    let c = caller(&app, peer.ip(), &h).await?;
    let db = app.db.clone();
    blocking(move || db.rename_device(c.user.id, &id, &b.name)).await?;
    Ok(StatusCode::NO_CONTENT)
}

#[derive(Deserialize)]
struct Push {
    ops: Vec<Value>,
}

fn check_op(op: &Value) -> Result<(String, String), String> {
    let o = op.as_object().ok_or("each op is an object")?;
    let s = |k: &str| o.get(k).and_then(Value::as_str);
    let id = s("id")
        .filter(|i| !i.is_empty() && i.len() <= 200)
        .ok_or("each op needs an id")?;
    for k in ["lab", "entity", "field", "hlc", "node"] {
        if s(k).is_none() {
            return Err(format!("op {id} has no {k}"));
        }
    }
    Ok((id.to_string(), op.to_string()))
}

async fn push(
    State(app): State<Shared>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    h: HeaderMap,
    Json(p): Json<Push>,
) -> ApiResult<Json<Value>> {
    sync_on(&app)?;
    let c = caller(&app, peer.ip(), &h).await?;
    if p.ops.len() > MAX_OPS_PER_PUSH {
        return Err(err(
            StatusCode::PAYLOAD_TOO_LARGE,
            &format!("send at most {MAX_OPS_PER_PUSH} ops at a time"),
        ));
    }
    let ops = p
        .ops
        .iter()
        .map(check_op)
        .collect::<Result<Vec<_>, _>>()
        .map_err(|m| ApiError(StatusCode::BAD_REQUEST, m))?;
    let n = ops.len();
    let db = app.db.clone();
    let stored = blocking(move || db.push(c.user.id, &ops)).await?;
    app.metrics.ops_pushed.fetch_add(stored as u64, Relaxed);
    Ok(Json(json!({ "received": n, "stored": stored })))
}

#[derive(Deserialize)]
struct PullQuery {
    #[serde(default)]
    since: i64,
    limit: Option<i64>,
}

async fn pull(
    State(app): State<Shared>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    h: HeaderMap,
    Query(q): Query<PullQuery>,
) -> ApiResult<Response> {
    sync_on(&app)?;
    let c = caller(&app, peer.ip(), &h).await?;
    let limit = q.limit.unwrap_or(500).clamp(1, MAX_PULL);
    let db = app.db.clone();
    let (ops, next) = blocking(move || db.pull(c.user.id, q.since.max(0), limit)).await?;
    app.metrics.ops_pulled.fetch_add(ops.len() as u64, Relaxed);
    // The ops are stored as JSON already; join them without parsing.
    let body = format!("{{\"ops\":[{}],\"next\":{next}}}", ops.join(","));
    Ok(([(header::CONTENT_TYPE, "application/json")], Body::from(body)).into_response())
}

async fn update_status(State(app): State<Shared>) -> Json<update::Status> {
    Json(app.updates.status(&app.cfg).await)
}

async fn update_start(
    State(app): State<Shared>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    h: HeaderMap,
) -> ApiResult<Json<Value>> {
    if app.cfg.update != UpdateMode::Auto {
        return Err(err(
            StatusCode::FORBIDDEN,
            "updating from the app is off on this server (FNT_UPDATE=auto turns it on)",
        ));
    }
    let c = caller(&app, peer.ip(), &h).await?;
    if !c.user.admin {
        return Err(err(StatusCode::FORBIDDEN, "only the server's admin can update it"));
    }
    update::start(&app.cfg)
        .await
        .map_err(|m| ApiError(StatusCode::BAD_GATEWAY, m))?;
    Ok(Json(json!({ "started": true })))
}
