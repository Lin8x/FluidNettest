// Speed test against your own Agent (a FluidNettest server you're signed in to), so no third
// party sees the test. Also used by the Wi-Fi survey's active readings.

import { sync } from "../sync/client.svelte";

export interface SpeedResult {
  /** Megabits per second. */
  down: number;
  up: number;
  /** Round trip in ms: median, and jitter (mean difference between consecutive pings). */
  ping: number;
  jitter: number;
  /** Share of pings that got no answer, 0 to 1. */
  loss: number;
  server: string;
  time: number;
}

export const hasAgent = () => !!sync.saved;

function agent() {
  const s = sync.saved;
  if (!s) throw new Error("The speed test runs against your own Agent. Connect one in Settings > Agent and sync.");
  return { base: `${s.server}/api/v1/agent/speed`, auth: { authorization: `Bearer ${s.token}` }, server: s.server };
}

/** Pings: small requests, timed one after the other. */
export async function latency(count = 8, timeoutMs = 2000): Promise<{ ping: number; jitter: number; loss: number }> {
  const a = agent();
  const times: number[] = [];
  let lost = 0;
  for (let i = 0; i < count; i++) {
    const c = new AbortController();
    const t = setTimeout(() => c.abort(), timeoutMs);
    const start = performance.now();
    try {
      const r = await fetch(`${a.base}/down?bytes=1&n=${Date.now()}${i}`, { headers: a.auth, signal: c.signal, cache: "no-store" });
      await r.arrayBuffer();
      if (!r.ok) throw new Error(String(r.status));
      times.push(performance.now() - start);
    } catch {
      lost++;
    } finally {
      clearTimeout(t);
    }
  }
  if (!times.length) throw new Error(`Your Agent at ${a.server} didn't answer.`);
  const sorted = [...times].sort((x, y) => x - y);
  const jitter = times.length > 1 ? times.slice(1).reduce((s, v, i) => s + Math.abs(v - times[i]), 0) / (times.length - 1) : 0;
  return { ping: sorted[Math.floor(sorted.length / 2)], jitter, loss: lost / count };
}

/** Moves data for about `seconds` on `streams` connections at once and returns Mbit/s. */
async function transfer(dir: "down" | "up", seconds: number, streams: number, progress?: (mbps: number) => void): Promise<number> {
  const a = agent();
  const end = performance.now() + seconds * 1000;
  const start = performance.now();
  let bytes = 0;
  const chunk = 4 << 20;
  const body = dir === "up" ? crypto.getRandomValues(new Uint8Array(65536)) : null;
  const blob = body ? new Blob(Array.from({ length: chunk / body.length }, () => body)) : null;
  const one = async () => {
    while (performance.now() < end) {
      if (dir === "down") {
        const r = await fetch(`${a.base}/down?bytes=${chunk}&n=${Math.random()}`, { headers: a.auth, cache: "no-store" });
        if (!r.ok) throw new Error(`Your Agent answered ${r.status}.`);
        const reader = r.body?.getReader();
        if (!reader) {
          bytes += (await r.arrayBuffer()).byteLength;
          continue;
        }
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          bytes += value.byteLength;
          progress?.((bytes * 8) / ((performance.now() - start) / 1000) / 1e6);
        }
      } else {
        const r = await fetch(`${a.base}/up`, { method: "POST", headers: { ...a.auth, "content-type": "application/octet-stream" }, body: blob });
        if (!r.ok) throw new Error(`Your Agent answered ${r.status}.`);
        bytes += ((await r.json()) as { bytes: number }).bytes;
        progress?.((bytes * 8) / ((performance.now() - start) / 1000) / 1e6);
      }
    }
  };
  await Promise.all(Array.from({ length: streams }, one));
  return (bytes * 8) / ((performance.now() - start) / 1000) / 1e6;
}

export async function speedTest(opts: { seconds?: number; streams?: number; onPhase?: (phase: "ping" | "down" | "up", mbps?: number) => void } = {}): Promise<SpeedResult> {
  const seconds = opts.seconds ?? 6;
  const streams = opts.streams ?? 4;
  opts.onPhase?.("ping");
  const l = await latency();
  opts.onPhase?.("down", 0);
  const down = await transfer("down", seconds, streams, (m) => opts.onPhase?.("down", m));
  opts.onPhase?.("up", 0);
  const up = await transfer("up", seconds, streams, (m) => opts.onPhase?.("up", m));
  return { down, up, ...l, server: agent().server, time: Date.now() };
}
