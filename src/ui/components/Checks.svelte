<script lang="ts">
  import type { Check } from "../state.svelte";
  import { app } from "../state.svelte";
  import Icon from "./Icon.svelte";

  let { checks, target, tool, evidence = "" }: { checks: Check[]; target: string; tool: string; evidence?: string } = $props();
  const order = ["critical", "high", "medium", "low", "info", "pass"];
  const sorted = $derived([...checks].sort((a, b) => order.indexOf(a.severity) - order.indexOf(b.severity)));
  const issues = $derived(checks.filter((c) => c.severity !== "pass" && c.severity !== "info").length);
</script>

<div class="checks">
  <div class="head">
    <span class="muted">{issues ? `${issues} issue${issues > 1 ? "s" : ""}` : "No issues found"} · {checks.length} check{checks.length === 1 ? "" : "s"}</span>
    {#if issues}
      <button class="btn" onclick={() => app.addFindings(checks, target, tool, evidence)}><Icon name="plus" size={15} /> Add to findings</button>
    {/if}
  </div>
  <ul>
    {#each sorted as c (c.id + c.title)}
      <li class="sev-{c.severity}">
        <span class="badge sev-{c.severity}">{c.severity === "pass" ? "OK" : c.severity}</span>
        <div class="body">
          <div class="title">{c.title}</div>
          {#if c.detail}<div class="detail mono">{c.detail}</div>{/if}
          {#if c.fix}<div class="fix"><strong>Fix:</strong> {c.fix}</div>{/if}
        </div>
      </li>
    {/each}
  </ul>
</div>

<style>
  .checks { display: flex; flex-direction: column; gap: 8px; }
  .head { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
  li { display: flex; gap: 10px; align-items: flex-start; padding: 10px 12px; background: var(--elevated); border-radius: var(--r-md); box-shadow: var(--shadow-sm); }
  .body { min-width: 0; flex: 1; }
  .title { font-weight: 600; }
  .detail { color: var(--secondary); font-size: 12px; word-break: break-word; white-space: pre-wrap; margin-top: 2px; }
  .fix { font-size: 12.5px; margin-top: 4px; }
</style>
