#!/usr/bin/env bash
# Where things stand: your checkout, main on GitHub, the latest release and what's waiting to ship.
# Read-only: it changes nothing except refreshing origin with git fetch.
#   ./scripts/status.sh             fetch, then show everything
#   ./scripts/status.sh --json      the same as JSON, for scripts
#   ./scripts/status.sh --no-fetch  skip git fetch and use what you fetched last (works offline)
#
# GitHub is read with the GitHub CLI (gh) when it's installed and signed in, otherwise with the
# public API (set GITHUB_TOKEN for a higher rate limit). Drafts are only visible through gh.
source "$(dirname "$0")/_lib.sh"

for a in "$@"; do
  case "$a" in
    --json|--no-fetch) ;;
    -h|--help) sed -n '2,9p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) die "Unknown option: $a (try --help)" ;;
  esac
done
have git || die "git is not installed."
have node || die "Node.js is not installed. Run ./scripts/doctor.sh."

export FNT_COLOR="${B:+1}"
exec node --input-type=module - "$@" <<'JS'
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import { assetNames, REPO as DEFAULT_REPO } from "./scripts/release-assets.mjs";

const argv = process.argv.slice(2);
const asJson = argv.includes("--json");
const doFetch = !argv.includes("--no-fetch");
const color = !!process.env.FNT_COLOR && !asJson;
const c = (code) => (s) => (color ? `\x1b[${code}m${s}\x1b[0m` : String(s));
const bold = c(1), dim = c(2), red = c(31), green = c(32), yellow = c(33), blue = c(34);

const sh = (cmd, args, opts = {}) => {
  const r = spawnSync(cmd, args, { encoding: "utf8", maxBuffer: 64 << 20, ...opts });
  return r.status === 0 ? r.stdout.trim() : null;
};
const git = (...a) => sh("git", a);
const works = (cmd, args) => spawnSync(cmd, args, { stdio: "ignore" }).status === 0;
const semver = (v) => (v || "").replace(/^v/, "");
const cmpVer = (a, b) => {
  const p = (v) => { const [core, pre] = semver(v).split("-", 2); return [...core.split(".").map(Number), pre]; };
  const [x, y] = [p(a), p(b)];
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0);
  if (x[3] === y[3]) return 0;
  if (!x[3]) return 1;
  if (!y[3]) return -1;
  return x[3] < y[3] ? -1 : 1;
};
const ago = (iso) => {
  if (!iso) return "";
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  const [n, u] = s < 3600 ? [s / 60, "minute"] : s < 86400 ? [s / 3600, "hour"] : [s / 86400, "day"];
  const k = Math.max(1, Math.floor(n));
  return `${k} ${u}${k === 1 ? "" : "s"} ago`;
};
const day = (iso) => (iso ? iso.slice(0, 10) : "?");
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

// ---- Repository ----------------------------------------------------------------------------
let repo = DEFAULT_REPO;
const remote = git("remote", "get-url", "origin") || "";
const m = remote.match(/github\.com[:/]([^/]+)\/([^/]+?)(?:\.git)?\/?$/i);
if (m) repo = `${m[1]}/${m[2]}`;
const pkgUrl = JSON.parse(fs.readFileSync("package.json", "utf8")).repository?.url || "";
const pm = pkgUrl.match(/github\.com\/([^/]+)\/([^/]+?)(?:\.git)?$/i);
if (pm && pm[1].toLowerCase() + "/" + pm[2].toLowerCase() === repo.toLowerCase()) repo = `${pm[1]}/${pm[2]}`; // keep the proper casing

// ---- git fetch -----------------------------------------------------------------------------
const notes = [];
let fetched = null;
if (doFetch) {
  const r = spawnSync("git", ["fetch", "--quiet", "--tags", "origin"], { encoding: "utf8", timeout: 60000 });
  fetched = r.status === 0;
  if (!fetched) notes.push(`git fetch failed, so origin/main is from your last fetch: ${(r.stderr || "timed out").trim().split("\n").pop()}`);
}
const lastFetch = (() => {
  try { return fs.statSync(".git/FETCH_HEAD").mtime.toISOString(); } catch { return null; }
})();

// ---- Local ---------------------------------------------------------------------------------
const pkgVersion = (ref) => {
  const txt = ref ? git("show", `${ref}:package.json`) : fs.readFileSync("package.json", "utf8");
  try { return JSON.parse(txt).version; } catch { return null; }
};
const commitInfo = (ref) => {
  const out = git("log", "-1", "--format=%h%x00%s%x00%cI%x00%an", ref);
  if (!out) return null;
  const [sha, subject, date, author] = out.split("\0");
  return { sha, subject, date, author };
};
const hasMain = !!git("rev-parse", "-q", "--verify", "refs/remotes/origin/main");
const branch = git("rev-parse", "--abbrev-ref", "HEAD");
const porcelain = git("status", "--porcelain") || "";
const changes = porcelain ? porcelain.split("\n").length : 0;
let ahead = null, behind = null;
if (hasMain) {
  const lr = git("rev-list", "--left-right", "--count", "HEAD...origin/main");
  if (lr) [ahead, behind] = lr.split(/\s+/).map(Number);
}
const tags = (git("tag", "--list", "v[0-9]*", "--sort=-v:refname") || "").split("\n").filter(Boolean);
const local = {
  branch,
  version: pkgVersion(),
  latest_tag: tags[0] || null,
  head_tag: git("describe", "--tags", "--exact-match", "--match", "v[0-9]*", "HEAD") || null,
  commit: commitInfo("HEAD"),
  uncommitted_changes: changes,
  ahead_of_main: ahead,
  behind_main: behind,
};
const main = hasMain
  ? { version: pkgVersion("origin/main"), commit: commitInfo("origin/main"), fetched, last_fetch: lastFetch }
  : null;
if (!hasMain) notes.push("There's no origin/main yet. Run without --no-fetch, or check the origin remote.");

// ---- GitHub --------------------------------------------------------------------------------
// gh first (signed in, so drafts show up), then the public API with curl.
const haveGh = works("gh", ["--version"]);
const curlOk = works("curl", ["--version"]);
let via = haveGh ? "gh" : curlOk ? "public API" : null;
let ghError = null;
const viaGh = (path) => {
  const r = spawnSync("gh", ["api", "-H", "Accept: application/vnd.github+json", path], { encoding: "utf8", maxBuffer: 64 << 20, timeout: 30000 });
  return r.status === 0 ? { out: r.stdout } : { err: `gh: ${(r.stderr || "").trim().split("\n").pop()}` };
};
const viaCurl = (path) => {
  const args = ["-sS", "--max-time", "20", "-w", "\n%{http_code}", "-H", "Accept: application/vnd.github+json", "-H", "User-Agent: fluidnettest-status"];
  if (process.env.GITHUB_TOKEN) args.push("-H", `Authorization: Bearer ${process.env.GITHUB_TOKEN}`);
  const r = spawnSync("curl", [...args, `https://api.github.com/${path}`], { encoding: "utf8", maxBuffer: 64 << 20 });
  const code = (r.stdout || "").match(/\n(\d{3})$/)?.[1];
  const body = (r.stdout || "").replace(/\n\d{3}$/, "");
  if (r.status === 0 && code === "200") return { out: body };
  return { err: code ? `HTTP ${code}${/rate limit/i.test(body) ? " (rate limited: sign in with gh auth login or set GITHUB_TOKEN)" : ""}` : (r.stderr || "").trim() || "curl failed" };
};
const api = (path) => {
  if (ghError) return null;
  let res = { err: "neither gh nor curl is installed" };
  if (via === "gh") {
    res = viaGh(path);
    if (res.err && curlOk) { const g = res.err; res = viaCurl(path); via = "public API"; if (res.err) res.err = `${g}; ${res.err}`; }
  } else if (via === "public API") res = viaCurl(path);
  if (res.err) { ghError = res.err; return null; }
  try { return JSON.parse(res.out); } catch { ghError = "GitHub sent something that isn't JSON"; return null; }
};

const releases = api(`repos/${repo}/releases?per_page=30`);
const github = { reachable: !!releases, via, can_see_drafts: via === "gh", error: null };
let release = null, prerelease = null, drafts = [], prs = null, runs = null;

const summarizeRelease = (r) => {
  if (!r) return null;
  const names = new Set(r.assets.map((a) => a.name));
  const expected = expectedAssets();
  const missing = expected.filter((n) => !names.has(n));
  return {
    version: semver(r.tag_name),
    tag: r.tag_name,
    name: r.name,
    channel: r.prerelease ? "beta" : "stable",
    published_at: r.published_at,
    url: r.html_url,
    assets: r.assets.length,
    missing_assets: missing,
    complete: missing.length === 0,
  };
};
function expectedAssets() {
  // Every file the Release workflow attaches (.github/workflows/release.yml). Updater .sig files
  // and the TestFlight .ipa depend on optional secrets, so they aren't required here.
  const mac = assetNames("macos");
  const winX = assetNames("windows", "x86_64"), winA = assetNames("windows", "aarch64");
  const linX = assetNames("linux", "x86_64"), linA = assetNames("linux", "aarch64");
  return [
    mac.dmg, mac.app,
    winX.nsis, winX.msi, winX.portable, winA.nsis, winA.portable, // no MSI for Windows on Arm
    ...Object.values(linX), ...Object.values(linA),
    "FluidNettest-web.zip", "FluidNettest.apk", "FluidNettest-iOS-Xcode.zip",
    "install.sh", "install.ps1", "io.github.lin8x.fluidnettest.metainfo.xml", "FluidNettest-sbom.spdx.json",
    "latest.json", "BINARIES.sha256", "SHA256SUMS", "SHA256SUMS.asc",
  ];
}

if (releases) {
  const published = releases.filter((r) => !r.draft).sort((a, b) => cmpVer(b.tag_name, a.tag_name));
  const stable = published.find((r) => !r.prerelease);
  const beta = published.find((r) => r.prerelease);
  release = summarizeRelease(stable || null);
  if (beta && (!stable || cmpVer(beta.tag_name, stable.tag_name) > 0)) prerelease = summarizeRelease(beta);
  drafts = releases.filter((r) => r.draft).map((r) => ({ tag: r.tag_name, name: r.name, created_at: r.created_at, url: r.html_url }));

  const pulls = api(`repos/${repo}/pulls?state=open&per_page=100`);
  if (pulls) {
    prs = pulls
      .filter((p) => /\brelease\b/i.test(p.title) || /release/i.test(p.head.ref) || p.labels.some((l) => /release/i.test(l.name)))
      .map((p) => ({ number: p.number, title: p.title, branch: p.head.ref, url: p.html_url, draft: p.draft }));
  }
  const wr = api(`repos/${repo}/actions/workflows/release.yml/runs?per_page=15`);
  if (wr) {
    const all = wr.workflow_runs.map((r) => ({
      id: r.id, ref: r.head_branch, event: r.event, status: r.status, conclusion: r.conclusion,
      started_at: r.run_started_at || r.created_at, url: r.html_url,
    }));
    const running = all.filter((r) => r.status !== "completed");
    // A failure counts until a later run for the same tag succeeds.
    const failed = all.filter((r, i) => r.status === "completed" && ["failure", "timed_out", "startup_failure"].includes(r.conclusion)
      && !all.slice(0, i).some((s) => s.ref === r.ref && s.conclusion === "success"));
    runs = { running, failed: failed.slice(0, 5) };
  }
}
github.error = ghError;

// ---- Waiting to be released ----------------------------------------------------------------
// Commits on main since the latest stable release (falls back to the newest local stable tag).
const baseTag = release?.tag || tags.find((t) => !t.includes("-")) || null;
const TYPES = ["feat", "fix", "perf", "refactor", "revert", "docs", "test", "build", "ci", "style", "chore"];
const LABEL = { feat: "Features", fix: "Fixes", perf: "Performance", refactor: "Refactoring", revert: "Reverts", docs: "Docs", test: "Tests", build: "Build", ci: "CI", style: "Style", chore: "Chores", other: "Other" };
let pending = null;
if (hasMain) {
  const haveBase = baseTag && git("rev-parse", "-q", "--verify", `refs/tags/${baseTag}`);
  const range = haveBase ? `${baseTag}..origin/main` : "origin/main";
  const log = git("log", "--no-merges", "--format=%h%x00%s%x00%b%x1e", range) || "";
  const commits = log.split("\x1e").map((s) => s.trim()).filter(Boolean).map((s) => {
    const [sha, subject, body = ""] = s.split("\0");
    const cm = subject.match(/^(\w+)(?:\(([^)]*)\))?(!)?:\s*(.*)$/);
    const type = cm && TYPES.includes(cm[1].toLowerCase()) ? cm[1].toLowerCase() : "other";
    const breaking = !!(cm && cm[3]) || /^BREAKING[ -]CHANGE:/m.test(body);
    // The Release workflow commits the package manifests to main after each release: not new work.
    const bookkeeping = /^Update package manifests for v\d/.test(subject);
    return { sha, subject, type, scope: cm?.[2] || null, breaking, bookkeeping };
  });
  const work = commits.filter((x) => !x.bookkeeping);
  const groups = {};
  for (const x of work) (groups[x.type] ||= []).push({ sha: x.sha, subject: x.subject, breaking: x.breaking });

  let next = null, nextVia = null;
  if (work.length && baseTag) {
    if (works("git-cliff", ["--version"])) {
      const v = sh("git-cliff", ["--bumped-version", "--unreleased"]);
      if (v) { next = semver(v); nextVia = "git cliff --bumped-version"; }
    }
    if (!next) {
      const [maj, min, pat] = semver(baseTag).split("-")[0].split(".").map(Number);
      const breaking = work.some((x) => x.breaking), feat = work.some((x) => x.type === "feat");
      // Before 1.0, breaking changes bump the minor version (as git-cliff does by default).
      if (breaking && maj > 0) next = `${maj + 1}.0.0`;
      else if (breaking || feat) next = `${maj}.${min + 1}.0`;
      else next = `${maj}.${min}.${pat + 1}`;
      nextVia = "conventional commits (install git-cliff to use its rules)";
    }
  }
  pending = {
    since: haveBase ? baseTag : null,
    count: work.length,
    ignored_bookkeeping: commits.length - work.length,
    groups,
    next_version: next,
    next_version_via: nextVia,
  };
}

// ---- Summary -------------------------------------------------------------------------------
const relV = release?.version;
const parts = [];
let state = "ok";
if (!hasMain) { parts.push("origin/main is unknown"); state = "unknown"; }
else if (!github.reachable) {
  parts.push(`GitHub unreachable: local ${local.version}, main ${main.version}${baseTag ? `, last tag ${semver(baseTag)}` : ""}`);
  if (pending?.count) parts.push(`main is ${plural(pending.count, "commit")} ahead of ${baseTag}${pending.next_version ? ` → next would be ${pending.next_version}` : ""}`);
  state = "unknown";
} else {
  const running = runs?.running?.[0];
  if (running) { parts.push(`release ${running.ref} is building now`); state = "building"; }
  const unreleasedTag = tags.find((t) => (!relV || cmpVer(t, relV) > 0) && !releases.some((r) => r.tag_name === t && !r.draft));
  if (unreleasedTag && running?.ref !== unreleasedTag) { parts.push(`${unreleasedTag} is tagged but not released`); state = "attention"; }
  if (!release) { parts.push("no release yet"); if (state === "ok") state = "pending"; }
  else if (pending?.count) {
    parts.push(`main is ${plural(pending.count, "commit")} ahead of release ${relV}${pending.next_version ? ` → next would be ${pending.next_version}` : ""}`);
    if (state === "ok") state = "pending";
  } else if (main.version !== relV && cmpVer(main.version, relV) > 0 && !running) {
    parts.push(`main says ${main.version} but the latest release is ${relV}`);
    state = "pending";
  }
  if (release && !release.complete) { parts.push(`release ${relV} is missing ${plural(release.missing_assets.length, "file")}`); state = "attention"; }
  if (runs?.failed?.length) { parts.push(`${plural(runs.failed.length, "failed release build")}`); state = "attention"; }
}
if (hasMain) {
  if (behind) parts.push(`local is ${plural(behind, "commit")} behind main`);
  if (ahead) parts.push(`local is ${plural(ahead, "commit")} ahead of main`);
  if (changes) parts.push(`${plural(changes, "uncommitted change")}`);
  if ((behind || ahead || changes) && state === "ok") state = "local";
}
let summary;
if (state === "ok" && relV && local.version === main.version && main.version === relV) summary = `Up to date: local = main = release ${relV}`;
else summary = parts.join("; ") || "Nothing to report";
const summaryText = summary.charAt(0).toUpperCase() + summary.slice(1);

// ---- Output --------------------------------------------------------------------------------
if (asJson) {
  console.log(JSON.stringify({ repo, local, main, github, release, prerelease, pending, drafts, release_prs: prs, release_runs: runs, notes, summary: summaryText, state }, null, 2));
  process.exit(0);
}

const W = 10;
const row = (k, v) => console.log(`  ${dim(k.padEnd(W))} ${v}`);
const head = (t) => console.log(`\n${blue("›")} ${bold(t)}`);
const commitLine = (ci) => (ci ? `${ci.sha} ${ci.subject} ${dim(`(${ago(ci.date)})`)}` : "?");

console.log(`${bold("FluidNettest status")} ${dim(`· ${repo}${via ? ` · GitHub via ${via}` : ""}`)}`);
for (const n of notes) console.log(`${yellow("•")} ${n}`);

head("Local");
row("branch", branch === "main" ? branch : `${branch} ${yellow("(not main)")}`);
row("version", local.version);
row("tag", local.latest_tag ? `${local.latest_tag}${local.head_tag ? dim(" (checked out)") : ""}` : dim("none"));
row("commit", commitLine(local.commit));
row("changes", changes ? yellow(`${plural(changes, "uncommitted change")}`) : green("clean"));
if (hasMain) {
  const sync = !ahead && !behind ? green("in sync with origin/main")
    : yellow(`${ahead} ahead, ${behind} behind origin/main`);
  row("main", sync);
}

head("main on GitHub");
if (main) {
  row("version", main.version);
  row("commit", commitLine(main.commit));
  if (!doFetch) row("fetched", dim(lastFetch ? `${ago(lastFetch)} (--no-fetch)` : "never"));
} else console.log(`  ${dim("unknown")}`);

head("Latest release");
const relLine = (r) => {
  row("version", `${bold(r.version)} ${r.channel === "stable" ? green("stable") : yellow("beta")} ${dim(`· ${day(r.published_at)} (${ago(r.published_at)})`)}`);
  row("files", r.complete ? green(`all ${r.assets} files attached, SHA256SUMS.asc included`)
    : red(`missing ${r.missing_assets.length}: ${r.missing_assets.join(", ")}`));
  row("link", dim(r.url));
};
if (!github.reachable) console.log(`  ${red("✗")} Couldn't reach GitHub${via ? ` via ${via}` : ""}: ${ghError}`);
else {
  if (release) relLine(release); else console.log(`  ${dim("no stable release yet")}`);
  if (prerelease) { console.log(`  ${dim("newer pre-release:")}`); relLine(prerelease); }
}

head(`Waiting to be released${pending?.since ? dim(` (main since ${pending.since})`) : ""}`);
if (!pending) console.log(`  ${dim("unknown")}`);
else if (!pending.count) console.log(`  ${green("nothing")}: main has no new commits since ${pending.since || "the start"}${pending.ignored_bookkeeping ? dim(` (${plural(pending.ignored_bookkeeping, "manifest update")} from the release workflow ignored)`) : ""}`);
else {
  for (const t of [...TYPES, "other"]) {
    const g = pending.groups[t];
    if (!g) continue;
    console.log(`  ${bold(LABEL[t])} ${dim(`(${g.length})`)}`);
    for (const x of g) console.log(`    ${dim(x.sha)} ${x.subject}${x.breaking ? red(" BREAKING") : ""}`);
  }
  if (pending.ignored_bookkeeping) console.log(`  ${dim(`(${plural(pending.ignored_bookkeeping, "manifest update")} from the release workflow not counted)`)}`);
  if (pending.next_version) row("next", `${bold(pending.next_version)} ${dim(`via ${pending.next_version_via}`)}`);
}
if (github.reachable) {
  if (drafts.length) for (const d of drafts) row("draft", `${d.tag || d.name} ${dim(d.url)}`);
  else row("drafts", via === "gh" ? dim("none") : dim("only visible with gh signed in"));
  if (prs === null) row("PRs", dim("couldn't check"));
  else if (prs.length) for (const p of prs) row("PR", `#${p.number} ${p.title} ${dim(p.url)}`);
  else row("PRs", dim("no open release PRs"));
  if (runs === null) row("builds", dim("couldn't check"));
  else {
    for (const r of runs.running) row("building", `${yellow(r.ref)} ${r.status}, started ${ago(r.started_at)} ${dim(r.url)}`);
    for (const r of runs.failed) row("failed", `${red(r.ref)} ${r.conclusion} ${ago(r.started_at)} ${dim(r.url)}`);
    if (!runs.running.length && !runs.failed.length) row("builds", dim("none running, no failures"));
  }
}

console.log("");
const mark = state === "ok" ? green("✓") : state === "attention" ? red("✗") : yellow("•");
console.log(`${mark} ${bold(summaryText)}`);
JS
