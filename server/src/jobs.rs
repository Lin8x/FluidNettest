// The Agent's timer: runs the checks an app put on a schedule while that app is closed.
//
// The app decides everything (what to check, in which scope, when, until when) and sends finished
// tool calls with a rule. This only keeps the time, runs the calls and holds the answers until
// the app fetches them. It never adds a target of its own.

use crate::api::{self, App, Shared};
use crate::db;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::HashSet;
use std::sync::{Arc, Mutex};
use std::time::Duration;

/// What may run on a schedule. Nothing here signs in to a device.
pub const TOOLS: &[&str] = &[
    "discover",
    "ports",
    "traceroute",
    "ping",
    "http_review",
    "tls",
    "domain",
    "dns",
    "vuln_match",
];
/// A capture for some minutes, which isn't one tool call.
pub const CAPTURE: &str = "capture";
const MAX_JOBS: usize = 20;
const MAX_CALLS: usize = 2000;
/// A capture keeps its newest packets, and of each the start: headers, names and addresses.
const CAPTURE_PACKETS: usize = 20_000;
const CAPTURE_HEX: usize = 512;

const MINUTE: i64 = 60_000;
const HOUR: i64 = 60 * MINUTE;
const DAY: i64 = 24 * HOUR;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Call {
    pub tool: String,
    #[serde(default)]
    pub args: Value,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Job {
    pub id: String,
    /// always, hourly, daily, weekly or monthly
    pub mode: String,
    #[serde(default)]
    pub at: String,
    /// 0 is Sunday.
    #[serde(default)]
    pub days: Vec<u8>,
    /// How long a capture takes.
    #[serde(default)]
    pub mins: u64,
    /// Unix ms: nothing from before this counts as missed.
    #[serde(default)]
    pub since: i64,
    /// Only runs on the network the plan names.
    #[serde(default)]
    pub local: bool,
    pub calls: Vec<Call>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct Net {
    pub gateway: String,
    #[serde(default)]
    pub mac: String,
}

/// One project's schedule.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct Plan {
    pub project: String,
    /// Unix ms: the client's permission ends here.
    #[serde(default)]
    pub until: Option<i64>,
    /// The app's time zone, as [from (Unix ms), minutes ahead of UTC], oldest first.
    #[serde(default)]
    pub offsets: Vec<(i64, i64)>,
    #[serde(default)]
    pub net: Option<Net>,
    pub jobs: Vec<Job>,
}

fn minutes(at: &str) -> Option<i64> {
    let (h, m) = at.split_once(':')?;
    let (h, m): (i64, i64) = (h.parse().ok()?, m.parse().ok()?);
    ((0..24).contains(&h) && (0..60).contains(&m)).then_some(h * 60 + m)
}

impl Plan {
    pub fn check(&self) -> Result<(), String> {
        if self.project.is_empty() || self.project.len() > 64 {
            return Err("`project` is 1 to 64 characters".into());
        }
        if self.jobs.len() > MAX_JOBS || self.offsets.len() > 100 {
            return Err(format!("at most {MAX_JOBS} jobs"));
        }
        let mut ids = HashSet::new();
        for j in &self.jobs {
            if j.id.is_empty() || j.id.len() > 32 || !ids.insert(&j.id) {
                return Err("every job needs its own `id`".into());
            }
            if j.calls.is_empty() || j.calls.len() > MAX_CALLS {
                return Err(format!("{}: 1 to {MAX_CALLS} calls", j.id));
            }
            if let Some(c) = j
                .calls
                .iter()
                .find(|c| c.tool != CAPTURE && !TOOLS.contains(&c.tool.as_str()))
            {
                return Err(format!("{} can't run on a schedule here", c.tool));
            }
            match j.mode.as_str() {
                "hourly" => {}
                "always" if j.calls.iter().all(|c| c.tool == CAPTURE) => {}
                "daily" | "monthly" if minutes(&j.at).is_some() => {}
                "weekly" if minutes(&j.at).is_some() && j.days.iter().any(|d| *d < 7) => {}
                _ => return Err(format!("{}: that isn't a time it can run at", j.id)),
            }
        }
        Ok(())
    }

    fn offset(&self, t: i64) -> i64 {
        let i = self.offsets.iter().rposition(|(from, _)| *from <= t).unwrap_or(0);
        self.offsets.get(i).map_or(0, |(_, m)| m.clamp(&-1440, &1440) * MINUTE)
    }
}

/// Day of the month (1 to 31) of a day counted from 1970-01-01.
fn day_of_month(days: i64) -> i64 {
    let z = days + 719_468;
    let doe = z.rem_euclid(146_097);
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    doy - (153 * mp + 2) / 5 + 1
}

/// The latest time at or before `now` a job should have run.
fn last_slot(p: &Plan, j: &Job, now: i64) -> i64 {
    let off = p.offset(now);
    let local = now + off;
    if j.mode == "hourly" {
        return local.div_euclid(HOUR) * HOUR - off;
    }
    let at = minutes(&j.at).unwrap_or(0) * MINUTE;
    let mut day = local.div_euclid(DAY);
    if day * DAY + at > local {
        day -= 1;
    }
    let fits = |d: i64| match j.mode.as_str() {
        "weekly" => j.days.contains(&((d + 4).rem_euclid(7) as u8)),
        "monthly" => day_of_month(d) == 1,
        _ => true,
    };
    let day = (0..32).map(|i| day - i).find(|d| fits(*d)).unwrap_or(day);
    // The clock may have changed since that day.
    let t = day * DAY + at;
    t - p.offset(t - off)
}

pub fn due(p: &Plan, j: &Job, last: i64, now: i64) -> bool {
    if p.until.is_some_and(|u| now > u) {
        return false;
    }
    if j.mode == "always" {
        return now - last >= j.mins.clamp(1, 60) as i64 * MINUTE;
    }
    last_slot(p, j, now) > last.max(j.since)
}

/// Captures for some minutes and returns the newest packets, cut short.
async fn capture(mins: u64) -> Result<Value, String> {
    use fnt_core::tools::call;
    let secs = mins.clamp(1, 60) * 60;
    let s = call("capture_start", json!({ "iface": "", "seconds": secs })).await?;
    let id = s["id"].clone();
    let mut frames: std::collections::VecDeque<Value> = Default::default();
    let (mut next, mut count) = (json!(0), 0usize);
    let error = loop {
        let r = match call("capture_poll", json!({ "id": id, "since": next })).await {
            Ok(r) => r,
            Err(e) => break Some(e),
        };
        let page = r["frames"].as_array().cloned().unwrap_or_default();
        count += page.len();
        let more = !page.is_empty();
        for mut f in page {
            if let Some(d) = f["data"].as_str().filter(|d| d.len() > CAPTURE_HEX) {
                f["data"] = json!(d[..CAPTURE_HEX]);
            }
            frames.push_back(f);
        }
        while frames.len() > CAPTURE_PACKETS {
            frames.pop_front();
        }
        next = r["next"].clone();
        if !more {
            if r["running"] != json!(true) {
                break r["error"].as_str().map(String::from);
            }
            tokio::time::sleep(Duration::from_secs(1)).await;
        }
    };
    let _ = call("capture_close", json!({ "id": id })).await;
    match error {
        Some(e) if count == 0 => Err(e),
        _ => Ok(json!({
            "link": s["link"], "count": count, "frames": frames, "net": network().await,
        })),
    }
}

async fn network() -> Value {
    tokio::task::spawn_blocking(|| serde_json::to_value(fnt_core::netinfo::info()).unwrap_or_default())
        .await
        .unwrap_or_default()
}

/// Whether this server is on the network the plan was made for.
fn same_net(want: &Net, have: &Value) -> bool {
    let mac = have["gateway_mac"].as_str().unwrap_or("");
    have["gateway"] == json!(want.gateway)
        && (want.mac.is_empty() || mac.is_empty() || mac.eq_ignore_ascii_case(&want.mac))
}

async fn one(app: Shared, c: Call, mins: u64) -> Value {
    let r = async {
        if c.tool == CAPTURE {
            return capture(mins).await;
        }
        api::check_targets(&app, &c.tool, &c.args).await.map_err(|e| e.1)?;
        fnt_core::tools::call(&c.tool, c.args.clone()).await
    }
    .await;
    match r {
        Ok(v) => json!({ "tool": c.tool, "args": c.args, "result": v }),
        Err(e) => json!({ "tool": c.tool, "args": c.args, "error": e }),
    }
}

/// Runs a job's calls, a few at a time, and returns the answers in order.
pub async fn run(app: &Shared, j: &Job) -> Vec<Value> {
    let mut out = Vec::with_capacity(j.calls.len());
    for part in j.calls.chunks(4) {
        let work: Vec<_> = part
            .iter()
            .map(|c| tokio::spawn(one(app.clone(), c.clone(), j.mins)))
            .collect();
        for (w, c) in work.into_iter().zip(part) {
            out.push(
                w.await
                    .unwrap_or_else(|e| json!({ "tool": c.tool, "args": c.args, "error": e.to_string() })),
            );
        }
    }
    out
}

fn may_run(app: &App, u: &db::User) -> bool {
    app.cfg.agent && (u.admin || app.cfg.agent_all_users)
}

/// Starts what is due, forever.
pub async fn timer(app: Shared) {
    let busy: Arc<Mutex<HashSet<String>>> = Default::default();
    // Scans take turns. A capture only listens, so nothing waits for it.
    let turn = Arc::new(tokio::sync::Semaphore::new(1));
    loop {
        tokio::time::sleep(Duration::from_secs(20)).await;
        let db = app.db.clone();
        let plans = match tokio::task::spawn_blocking(move || db.plans()).await {
            Ok(Ok(p)) => p,
            _ => continue,
        };
        let now = db::now() * 1000;
        let mut net: Option<Value> = None;
        for (user, plan) in plans {
            if !may_run(&app, &user) {
                continue;
            }
            for j in &plan.jobs {
                let key = format!("{}|{}|{}", user.id, plan.project, j.id);
                let last = app.db.job_last(user.id, &plan.project, &j.id).unwrap_or(now);
                if !due(&plan, j, last, now) || busy.lock().unwrap().contains(&key) {
                    continue;
                }
                if j.local {
                    if net.is_none() {
                        net = Some(network().await);
                    }
                    // Another network: tried again once it's back.
                    if !plan.net.as_ref().is_some_and(|w| same_net(w, net.as_ref().unwrap())) {
                        continue;
                    }
                }
                busy.lock().unwrap().insert(key.clone());
                let (app, busy, turn, j) = (app.clone(), busy.clone(), turn.clone(), j.clone());
                let (project, user) = (plan.project.clone(), user.clone());
                tokio::spawn(async move {
                    let _turn = match j.calls.iter().any(|c| c.tool == CAPTURE) {
                        true => None,
                        false => turn.acquire_owned().await.ok(),
                    };
                    let started = db::now() * 1000;
                    crate::log(
                        "info",
                        &format!("agent job {} for {}, {} calls", j.id, user.name, j.calls.len()),
                    );
                    let calls = run(&app, &j).await;
                    let body = json!({ "ended": db::now() * 1000, "calls": calls }).to_string();
                    if let Err(e) = app.db.job_done(user.id, &project, &j.id, started, &body) {
                        crate::log("error", &format!("agent job {} not saved: {e}", j.id));
                    }
                    busy.lock().unwrap().remove(&key);
                });
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn job(mode: &str, at: &str, days: &[u8]) -> Job {
        Job {
            id: "scan".into(),
            mode: mode.into(),
            at: at.into(),
            days: days.to_vec(),
            mins: 10,
            since: 0,
            local: false,
            calls: vec![Call {
                tool: "ports".into(),
                args: json!({}),
            }],
        }
    }
    // Tuesday 29 December 2026, 12:00 UTC.
    const NOON: i64 = 1_798_545_600_000;

    #[test]
    fn slots() {
        let p = Plan {
            project: "p".into(),
            offsets: vec![(0, 60)],
            ..Default::default()
        };
        assert_eq!(day_of_month(NOON / DAY), 29);
        assert_eq!(last_slot(&p, &job("hourly", "", &[]), NOON + 5 * MINUTE), NOON);
        // 02:00 an hour ahead of UTC is 01:00 UTC.
        assert_eq!(last_slot(&p, &job("daily", "02:00", &[]), NOON), NOON - 11 * HOUR);
        assert_eq!(last_slot(&p, &job("daily", "14:00", &[]), NOON), NOON - 23 * HOUR);
        // Monday, the day before.
        assert_eq!(last_slot(&p, &job("weekly", "02:00", &[1]), NOON), NOON - 35 * HOUR);
        assert_eq!(
            last_slot(&p, &job("monthly", "02:00", &[]), NOON),
            NOON - 11 * HOUR - 28 * DAY
        );
    }

    #[test]
    fn due_once_and_never_after_the_end() {
        let mut p = Plan::default();
        let mut j = job("daily", "02:00", &[]);
        assert!(due(&p, &j, 0, NOON));
        assert!(!due(&p, &j, NOON - 9 * HOUR, NOON));
        j.since = NOON - HOUR; // switched on after today's time
        assert!(!due(&p, &j, 0, NOON));
        j.since = 0;
        p.until = Some(NOON - 1);
        assert!(!due(&p, &j, 0, NOON));
    }

    #[test]
    fn plans_are_checked() {
        let mut p = Plan {
            project: "p".into(),
            jobs: vec![job("daily", "02:00", &[])],
            ..Default::default()
        };
        assert!(p.check().is_ok());
        p.jobs[0].calls[0].tool = "ssh_exec".into();
        assert!(p.check().is_err());
        p.jobs[0] = job("daily", "25:00", &[]);
        assert!(p.check().is_err());
        p.jobs[0] = job("always", "", &[]);
        assert!(p.check().is_err());
    }

    #[test]
    fn network_must_match() {
        let have = json!({ "gateway": "10.20.0.1", "gateway_mac": "AA:BB:CC:00:11:22" });
        let want = |g: &str, m: &str| Net {
            gateway: g.into(),
            mac: m.into(),
        };
        assert!(same_net(&want("10.20.0.1", "aa:bb:cc:00:11:22"), &have));
        assert!(same_net(&want("10.20.0.1", ""), &have));
        assert!(!same_net(&want("10.20.0.1", "aa:bb:cc:00:11:23"), &have));
        assert!(!same_net(&want("10.0.0.1", ""), &have));
    }
}
