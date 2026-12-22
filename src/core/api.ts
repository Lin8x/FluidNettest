// Where tools run.
//
//   native  the desktop and Android app: the Rust engine inside the app
//   agent   a FluidNettest server (Docker) you are signed in to: the engine on that server
//   browser the PWA with no Agent: only what a browser can do (DNS over HTTPS, RDAP, subnets)
//
// The interface asks `where(tool)` and shows what is possible.

import { sync } from "../sync/client.svelte";
import { isTauri } from "../ui/platform";
import { browserTool, BROWSER_TOOLS } from "./browser";

export type Where = "native" | "agent" | "browser" | "none";

export const ACTIVE_TOOLS = new Set(["traceroute", "default_creds", "tls", "http", "http_review", "ping", "ports", "banner", "discover", "ssh_exec", "audit_server", "audit_docker", "intel_crawl", "intel_doc_meta"]);

/** Which tools need a full engine (the app or an Agent). */
export function where(tool: string, preferAgent = false): Where {
  const agent = !!sync.saved;
  if (isTauri && !preferAgent) return "native";
  if (agent) return "agent";
  if (isTauri) return "native";
  if (BROWSER_TOOLS.has(tool)) return "browser";
  return "none";
}

export class ToolError extends Error {}

export async function runTool<T = unknown>(tool: string, args: Record<string, unknown>, preferAgent = false): Promise<T> {
  const w = where(tool, preferAgent);
  if (w === "native") {
    const { invoke } = await import("@tauri-apps/api/core");
    try {
      return await invoke<T>("tool", { name: tool, args });
    } catch (e) {
      throw new ToolError(String(e));
    }
  }
  if (w === "agent") {
    const s = sync.saved!;
    let res: Response;
    try {
      res = await fetch(`${s.server}/api/v1/agent/tools/${encodeURIComponent(tool)}`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${s.token}` },
        body: JSON.stringify(args),
      });
    } catch {
      throw new ToolError(`Can't reach your Agent at ${s.server}.`);
    }
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new ToolError((body as { error?: string }).error ?? `The Agent answered ${res.status}.`);
    return body as T;
  }
  if (w === "browser") return browserTool(tool, args) as Promise<T>;
  throw new ToolError("This tool needs the FluidNettest app or an Agent. A browser can't open raw network connections. Connect an Agent in Settings > Agent and sync.");
}

export function whereLabel(w: Where): string {
  return { native: "This device", agent: "Your Agent", browser: "This browser", none: "Unavailable here" }[w];
}
