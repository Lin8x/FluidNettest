<script lang="ts">
  import { allOn, HERE_ONLY, jobOf, setRule, useOf } from "../../../core/jobs";
  import { sync } from "../../../sync/client.svelte";
  import { atlas } from "../../atlas.svelte";
  import { deviceId } from "../../jobs.svelte";
  import { app } from "../../state.svelte";
  let { id, label, onset }: { id: string; label: string; onset?: (on: boolean) => void } = $props();
  const on = $derived(useOf(app.project, id) !== "off");
  function set(v: boolean) {
    const p = app.project, first = !p.jobs?.some((j) => j.id === id && j.where);
    // With an Agent, it keeps going while this device is off.
    const where = first && sync.saved && !HERE_ONLY.includes(id) ? { where: "agent" as const } : {};
    const name = id === "*" ? "Everything" : jobOf(id)!.label;
    atlas.change(id === "*" ? (v ? "Everything now keeps itself up to date" : "Everything is off, except what has its own times") : `${name}: ${v ? "on a schedule" : "schedule off"}`, (x) => setRule(x, id, id === "*" ? { on: v, ...where } : { use: v ? (allOn(x) ? "all" : "own") : "off", ...(allOn(x) ? {} : where) }, deviceId()));
    if (v && typeof Notification !== "undefined" && Notification.permission === "default") void Notification.requestPermission().catch(() => {});
    onset?.(v);
  }
</script>

<input class="switch" type="checkbox" aria-label={label} checked={on} onchange={(e) => set(e.currentTarget.checked)} />
