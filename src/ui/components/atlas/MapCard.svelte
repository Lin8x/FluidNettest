<script lang="ts">
  // The network map on Overview: small and still, a tap opens it.
  import { listed } from "../../../core/atlas";
  import { computeLayout } from "../../../core/maplayout";
  import { atlas } from "../../atlas.svelte";
  import { app } from "../../state.svelte";
  import MapDraw from "./MapDraw.svelte";
  const all = $derived(listed(atlas.data)), bad = $derived(all.filter((n) => n.problems.length).length);
  const nodes = $derived(atlas.data.items.filter((n) => !n.hidden));
  const arr = $derived(app.project.mapArr?.find((x) => x.id === "wide-kind"));
  const L = $derived(computeLayout({ nodes, via: (id) => atlas.get(id)?.via, tall: false, group: "kind", arr: arr && $state.snapshot(arr) }));
  const seen = $derived(Math.max(0, ...all.flatMap((n) => n.from.map((f) => f.at))));
  function open() {
    app.intelSub = "map";
    app.go("intel");
  }
</script>

<div class="atlas"><button class="card mapcard" onclick={open}><span class="mc-t"><strong>Network map</strong><span class="muted small">{all.length} item{all.length === 1 ? "" : "s"}{bad ? ` · ${bad} with problems` : ""}{seen ? ` · updated ${new Date(seen).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}` : ""}</span></span>
  <svg class="mini" viewBox="{L.x0} {L.y0} {L.x1 - L.x0} {L.y1 - L.y0}" aria-hidden="true"><MapDraw {L} {nodes} still /></svg></button></div>
