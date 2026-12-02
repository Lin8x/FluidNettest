// CVSS 3.1 base score calculator (FIRST specification, section 7).

const W = {
  AV: { N: 0.85, A: 0.62, L: 0.55, P: 0.2 },
  AC: { L: 0.77, H: 0.44 },
  PR_U: { N: 0.85, L: 0.62, H: 0.27 },
  PR_C: { N: 0.85, L: 0.68, H: 0.5 },
  UI: { N: 0.85, R: 0.62 },
  CIA: { H: 0.56, L: 0.22, N: 0 },
} as const;

export const METRICS: { key: string; name: string; values: [string, string][] }[] = [
  { key: "AV", name: "Attack vector", values: [["N", "Network"], ["A", "Adjacent"], ["L", "Local"], ["P", "Physical"]] },
  { key: "AC", name: "Attack complexity", values: [["L", "Low"], ["H", "High"]] },
  { key: "PR", name: "Privileges required", values: [["N", "None"], ["L", "Low"], ["H", "High"]] },
  { key: "UI", name: "User interaction", values: [["N", "None"], ["R", "Required"]] },
  { key: "S", name: "Scope", values: [["U", "Unchanged"], ["C", "Changed"]] },
  { key: "C", name: "Confidentiality", values: [["H", "High"], ["L", "Low"], ["N", "None"]] },
  { key: "I", name: "Integrity", values: [["H", "High"], ["L", "Low"], ["N", "None"]] },
  { key: "A", name: "Availability", values: [["H", "High"], ["L", "Low"], ["N", "None"]] },
];

/** Rounds up to one decimal the way the specification does (avoids floating-point surprises). */
export function roundup(x: number): number {
  const i = Math.round(x * 100000);
  return i % 10000 === 0 ? i / 100000 : (Math.floor(i / 10000) + 1) / 10;
}

export function parseVector(v: string): Record<string, string> | null {
  const parts = v.trim().split("/");
  if (!/^CVSS:3\.[01]$/.test(parts[0] ?? "")) return null;
  const m: Record<string, string> = {};
  for (const p of parts.slice(1)) {
    const [k, val] = p.split(":");
    m[k] = val;
  }
  for (const def of METRICS) if (!def.values.some(([c]) => c === m[def.key])) return null;
  return m;
}

export function score(vector: string): number | null {
  const m = parseVector(vector);
  if (!m) return null;
  const changed = m.S === "C";
  const iss = 1 - (1 - W.CIA[m.C as "H"]) * (1 - W.CIA[m.I as "H"]) * (1 - W.CIA[m.A as "H"]);
  const impact = changed ? 7.52 * (iss - 0.029) - 3.25 * Math.pow(iss - 0.02, 15) : 6.42 * iss;
  const pr = (changed ? W.PR_C : W.PR_U)[m.PR as "N"];
  const exploit = 8.22 * W.AV[m.AV as "N"] * W.AC[m.AC as "L"] * pr * W.UI[m.UI as "N"];
  if (impact <= 0) return 0;
  return changed ? roundup(Math.min(1.08 * (impact + exploit), 10)) : roundup(Math.min(impact + exploit, 10));
}

export function rating(s: number): "critical" | "high" | "medium" | "low" | "info" {
  return s >= 9 ? "critical" : s >= 7 ? "high" : s >= 4 ? "medium" : s > 0 ? "low" : "info";
}

export function vectorOf(m: Record<string, string>): string {
  return "CVSS:3.1/" + METRICS.map((d) => `${d.key}:${m[d.key] ?? d.values[0][0]}`).join("/");
}
