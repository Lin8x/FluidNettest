// Pairing links and QR codes: fluidnettest://pair?u=<server>&c=<code>. The link carries the
// server address and a one-time pairing code (10 minutes, once), never a password or a key.
import qrcode from "qrcode-generator";

export interface PairLink {
  server: string;
  code: string;
}

export function pairLink(p: PairLink): string {
  return `fluidnettest://pair?u=${encodeURIComponent(p.server)}&c=${encodeURIComponent(p.code)}`;
}

/** Reads a scanned or pasted pairing link. Returns null for anything else. */
export function parsePairLink(text: string): PairLink | null {
  const t = text.trim();
  if (!/^fluidnettest:\/\/pair\?/i.test(t)) return null;
  const q = new URLSearchParams(t.slice(t.indexOf("?") + 1));
  const server = (q.get("u") ?? "").trim();
  const code = (q.get("c") ?? "").trim().toUpperCase();
  if (!/^https?:\/\/[^\s/]+/i.test(server) || !/^[A-Z0-9]{4}-?[A-Z0-9]{4}$/.test(code)) return null;
  return { server: server.replace(/\/+$/, ""), code };
}

/** A QR code as one SVG path (dark modules), with its size in modules including a 4-module margin. */
export function qrPath(text: string): { d: string; size: number } {
  const q = qrcode(0, "M");
  q.addData(text);
  q.make();
  const n = q.getModuleCount();
  let d = "";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + 4} ${r + 4}h1v1h-1z`;
  return { d, size: n + 8 };
}
