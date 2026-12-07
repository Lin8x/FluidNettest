#!/usr/bin/env node
// Read-only overview of local, main on GitHub and the latest release. Changes nothing.
// Run it through ./scripts/status.sh [--json] [--no-fetch].
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expectedAssets, REPO } from "./release-assets.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const asJson = args.includes("--json");
const fetchFirst = !args.includes("--no-fetch");

const sh = (cmd, a, opts = {}) => {
  const r = spawnSync(cmd, a, { cwd: ROOT, encoding: "utf8", timeout: 30_000, ...opts });
  return r.status === 0 ? r.stdout.trim() : null;
};
const git = (...a) => sh("git", a);
const versionAt = (ref) => {
  const text = ref ? git("show", `${ref}:package.json`) : fs.readFileSync(path.join(ROOT, "package.json"), "utf8");
  try {
    return JSON.parse(text).version;
  } catch {
    return null;
  }
};

const notes = [];

// Local
let fetched = false;
if (fetchFirst) {
  fetched = sh("git", ["fetch", "--quiet", "--tags", "origin"], { timeout: 60_000 }) !== null;
  if (!fetched) notes.push("Couldn't fetch from GitHub, so main on GitHub may be out of date.");
}
const latestTag = git("describe", "--tags", "--abbrev=0", "--match", "v[0-9]*") ?? null;
const counts = git("rev-list", "--left-right", "--count", "HEAD...origin/main");
const [ahead, behind] = counts ? counts.split(/\s+/).map(Number) : [null, null];
const local = {
  branch: git("rev-parse", "--abbrev-ref", "HEAD"),
  version: versionAt(null),
  latestTag,
  commit: git("rev-parse", "--short", "HEAD"),
  uncommitted: (git("status", "--porcelain") ?? "").split("\n").filter(Boolean).length,
  ahead,
  behind,
};

// main on GitHub
const main = {
  version: versionAt("origin/main"),
  commit: git("log", "-1", "--format=%h %s (%cr)", "origin/main"),
};

// Releases: gh when signed in, else the public API.
async function releases() {
  if (sh("gh", ["auth", "status"]) !== null) {
    const out = sh("gh", ["api", `repos/${REPO}/releases?per_page=20`]);
    if (out) return { via: "gh", list: JSON.parse(out) };
  }
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=20`, { headers: { accept: "application/vnd.github+json", "user-agent": "fluidnettest-status" }, signal: AbortSignal.timeout(15_000) });
    if (res.ok) return { via: "api", list: await res.json() };
    notes.push(`GitHub answered ${res.status} for the releases list.`);
  } catch {
    notes.push("Can't reach GitHub, so the release status is unknown.");
  }
  return { via: null, list: null };
}

const describe = (r) => {
  if (!r) return null;
  const names = new Set(r.assets.map((a) => a.name));
  const want = expectedAssets();
  const missing = (list) => list.filter((n) => !names.has(n));
  return {
    version: r.tag_name.replace(/^v/, ""),
    tag: r.tag_name,
    date: (r.published_at ?? r.created_at ?? "").slice(0, 10),
    channel: r.prerelease ? "beta" : "stable",
    url: r.html_url,
    missingDownloads: missing(want.downloads),
    missingVerification: missing(want.verification),
  };
};

const rel = await releases();
const published = (rel.list ?? []).filter((r) => !r.draft);
const stable = describe(published.find((r) => !r.prerelease));
const newestPre = published.find((r) => r.prerelease);
const beta = newestPre && (!stable || new Date(newestPre.published_at) > new Date(stable.date)) ? describe(newestPre) : null;
const drafts = (rel.list ?? []).filter((r) => r.draft).map((r) => r.tag_name);

// Waiting to be released
const base = stable?.tag && git("rev-parse", "-q", "--verify", `refs/tags/${stable.tag}`) ? stable.tag : latestTag;
const range = base ? `${base}..origin/main` : "origin/main";
const log = (git("log", "--format=%h%x09%s%x09%b%x1e", fetched || !fetchFirst ? range : range.replace("origin/main", "HEAD")) ?? "")
  .split("\x1e")
  .map((l) => l.trim())
  .filter(Boolean);
const groups = {};
let bump = null;
const rank = { patch: 1, minor: 2, major: 3 };
for (const line of log) {
  const [hash, subject, body = ""] = line.split("\t");
  const m = /^(\w+)(\([^)]*\))?(!)?:\s/.exec(subject);
  const type = m ? m[1].toLowerCase() : "other";
  const breaking = !!m?.[3] || /BREAKING[ -]CHANGE/.test(body);
  (groups[type] ??= []).push(`${hash} ${subject}`);
  const b = breaking ? "major" : type === "feat" ? "minor" : "patch";
  if (!bump || rank[b] > rank[bump]) bump = b;
}
const nextVersion = (() => {
  const cur = stable?.version ?? (base ?? "").replace(/^v/, "");
  if (!bump || !/^\d+\.\d+\.\d+/.test(cur)) return null;
  const cliff = sh("git", ["cliff", "--bumped-version"]);
  if (cliff) return cliff.replace(/^v/, "");
  let [a, b, c] = cur.split("-")[0].split(".").map(Number);
  // Before 1.0, breaking changes bump the minor version.
  const eff = bump === "major" && a === 0 ? "minor" : bump;
  if (eff === "major") [a, b, c] = [a + 1, 0, 0];
  else if (eff === "minor") [b, c] = [b + 1, 0];
  else c += 1;
  return `${a}.${b}.${c}`;
})();
let workflows = [];
if (rel.via === "gh") {
  const out = sh("gh", ["run", "list", "--repo", REPO, "--workflow", "release.yml", "--limit", "5", "--json", "status,conclusion,displayTitle,url,createdAt"]);
  if (out) workflows = JSON.parse(out).filter((w) => w.status !== "completed" || w.conclusion === "failure");
}
const prs = (rel.via === "gh" ? JSON.parse(sh("gh", ["pr", "list", "--repo", REPO, "--json", "number,title,url"]) ?? "[]") : []).filter((p) =>
  /^(chore(\(release\))?:\s*release|release\b|v?\d+\.\d+\.\d+$)/i.test(p.title),
);

// Mockups
const mock = spawnSync("bash", ["scripts/mockup-status.sh"], { cwd: ROOT, encoding: "utf8", env: { ...process.env, NO_COLOR: "1" } });
const mockLines = (mock.stdout ?? "").trim().split("\n").filter(Boolean);
const mockups = {
  stale: mock.status === 1,
  lines: mockLines,
  summary: `${mockLines.length} mockup${mockLines.length === 1 ? "" : "s"}: ${["current", "draft", "superseded", "stale"]
    .map((k) => [k, mockLines.filter((l) => new RegExp(`\\b${k}\\b`).test(l.split(/\s{2,}/)[0])).length])
    .filter(([, n]) => n)
    .map(([k, n]) => `${n} ${k}`)
    .join(", ") || "none"}`,
};

// Summary
const relV = stable?.version;
let summary;
if (!relV) summary = `Release status unknown. Local ${local.version}, main ${main.version ?? "?"}.`;
else if (log.length === 0 && local.version === main.version && main.version === relV && !local.ahead && !local.behind) summary = `Up to date: local = main = release ${relV}`;
else {
  const parts = [];
  if (log.length) parts.push(`main is ${log.length} commit${log.length === 1 ? "" : "s"} ahead of release ${relV}${nextVersion ? ` → next would be ${nextVersion}` : ""}`);
  else parts.push(`main = release ${relV}`);
  if (local.ahead) parts.push(`local has ${local.ahead} unpushed commit${local.ahead === 1 ? "" : "s"}`);
  if (local.behind) parts.push(`local is ${local.behind} behind main`);
  if (local.uncommitted) parts.push(`${local.uncommitted} uncommitted change${local.uncommitted === 1 ? "" : "s"}`);
  summary = parts.join("; ");
}

const result = { local, main, release: { stable, beta, drafts, via: rel.via }, waiting: { since: base, commits: log.length, groups, nextVersion, workflows, prs }, mockups, notes, summary };

if (asJson) {
  console.log(JSON.stringify(result, null, 2));
} else {
  const color = process.stdout.isTTY && !process.env.NO_COLOR;
  const b = (s) => (color ? `\x1b[1m${s}\x1b[0m` : s);
  const d = (s) => (color ? `\x1b[2m${s}\x1b[0m` : s);
  const out = [];
  out.push(b("Local"));
  out.push(`  branch ${local.branch}, version ${local.version}, latest tag ${latestTag ?? "none"}, commit ${local.commit}`);
  out.push(`  ${local.uncommitted ? `${local.uncommitted} uncommitted change(s)` : "no uncommitted changes"}; ${local.ahead ?? "?"} ahead, ${local.behind ?? "?"} behind origin/main`);
  out.push(b("main on GitHub"));
  out.push(`  version ${main.version ?? "?"}, ${main.commit ?? "unknown"}`);
  out.push(b("Latest release"));
  const showRel = (r) => {
    out.push(`  ${r.version} (${r.channel}, ${r.date})  ${d(r.url)}`);
    out.push(`  downloads: ${r.missingDownloads.length ? `missing ${r.missingDownloads.join(", ")}` : "all attached"}`);
    out.push(`  checksums and signatures: ${r.missingVerification.length ? `missing ${r.missingVerification.join(", ")}` : "all attached"}`);
  };
  if (stable) showRel(stable);
  else out.push("  unknown");
  if (beta) {
    out.push("  newer pre-release:");
    showRel(beta);
  }
  out.push(b("Waiting to be released"));
  if (!log.length) out.push("  nothing");
  for (const [type, list] of Object.entries(groups)) {
    out.push(`  ${type} (${list.length})`);
    for (const c of list.slice(0, 10)) out.push(`    ${c}`);
    if (list.length > 10) out.push(d(`    … ${list.length - 10} more`));
  }
  if (nextVersion) out.push(`  next version: ${nextVersion}`);
  if (drafts.length) out.push(`  draft releases: ${drafts.join(", ")}`);
  for (const p of prs) out.push(`  release PR #${p.number}: ${p.title} ${d(p.url)}`);
  for (const w of workflows) out.push(`  release workflow ${w.status === "completed" ? w.conclusion : w.status}: ${w.displayTitle} ${d(w.url)}`);
  out.push(b("Mockups"));
  out.push(`  ${mockups.summary}${mockups.stale ? " (stale mockups: run ./scripts/mockup-status.sh)" : ""}`);
  for (const n of notes) out.push(`! ${n}`);
  out.push("");
  out.push(b(summary));
  console.log(out.join("\n"));
}
