<script lang="ts">
  // Export: the map as a picture, drawing or diagram, and everything as a table.
  import { layerOf } from "../../../core/kinds";
  import type { ProjectFile } from "../../../core/project";
  import * as I from "../../../core/intel";
  import { atlas, type Layer } from "../../atlas.svelte";
  import { trapFocus } from "../../focus";
  import { session } from "../../kept.svelte";
  import { everythingCsv, mapDrawio, mapPng, mapSvg } from "../../mapexport";
  import { exportBytes, exportText } from "../../platform";
  import { app } from "../../state.svelte";
  import Icon from "../Icon.svelte";
  const s = $derived(atlas.s), k = session(app.projectId, "mapexport", () => ({ hide: false }));
  let busy = $state("");
  const close = () => (s.sheet = null);
  const FORMATS = [["png", "image", "Picture (PNG)", "For a report or a chat"], ["drawio", "pencil", "Editable diagram (draw.io)", "Opens in diagrams.net and Lucidchart"], ["svg", "path", "Drawing (SVG)", "Sharp at any size"], ["csv", "list", "Everything as a table (CSV)", "One row per item, with its sources"], ["stix", "network", "For other intel tools (STIX)", "What Collect found, with its sources"]] as const;
  async function save(f: (typeof FORMATS)[number][0]) {
    if (busy) return;
    busy = f;
    try {
      const p = app.snapshot() as ProjectFile, show = $state.snapshot(s.show) as Record<Layer, boolean>;
      const o = { hide: k.hide, group: s.group, tall: atlas.arrId.startsWith("tall"), allLinks: s.allLinks, shown: (n: { kind: Parameters<typeof layerOf>[0] }) => layerOf(n.kind) === "note" || show[layerOf(n.kind) as Layer] };
      const name = `${p.name.replace(/[^\w-]+/g, "-").replace(/^-|-$/g, "") || "network"}-${f === "csv" ? "everything" : f === "stix" ? "stix" : "map"}`;
      if (f === "png") await exportBytes(await mapPng(p, o), `${name}.png`, "image/png");
      else if (f === "svg") await exportText((await mapSvg(p, o)).svg, `${name}.svg`, "image/svg+xml");
      else if (f === "drawio") await exportText(mapDrawio(p, o), `${name}.drawio`, "application/xml");
      else if (f === "csv") await exportText(`\ufeff${everythingCsv(p, k.hide)}`, `${name}.csv`, "text/csv");
      else await exportText(JSON.stringify(I.stix(p, k.hide || undefined), null, 1), `${name}.json`, "application/json");
      close();
    } catch (e) {
      app.toast(e instanceof Error ? e.message : String(e), "error");
    }
    busy = "";
  }
  const report = $derived(app.project.mapReport ?? "");
  const putReport = (v: "" | "full" | "hidden") => app.edit(app.projectId, (p) => (p.mapReport = v));
</script>

<div class="sheet-scrim" role="presentation" onclick={(e) => e.target === e.currentTarget && close()}>
  <div class="sheet card" role="dialog" aria-modal="true" aria-label="Export" use:trapFocus>
    <h2>Export</h2>
    <div class="card flush inner">{#each FORMATS as [f, icon, t, d] (f)}<button class="list-row" disabled={!!busy} onclick={() => save(f)}><span class="ticon">{#if busy === f}<span class="spinner"></span>{:else}<Icon name={icon} size={19} />{/if}</span><span class="txt"><strong>{t}</strong><span class="sub">{d}</span></span></button>{/each}</div>
    <label class="opt"><span class="txt"><strong>Hide addresses and people's names</strong><span class="sub">For sharing outside the team</span></span><input class="switch" type="checkbox" bind:checked={k.hide} onchange={() => report && putReport(k.hide ? "hidden" : "full")} /></label>
    <label class="opt"><span class="txt"><strong>Put the map in the project's report</strong><span class="sub">{report === "hidden" ? "Without addresses and names" : "Drawn again each time the report is made"}</span></span><input class="switch" type="checkbox" checked={!!report} onchange={(e) => putReport(e.currentTarget.checked ? (k.hide ? "hidden" : "full") : "")} /></label>
    <div class="actions"><button class="btn" onclick={close}>Done</button></div>
  </div>
</div>
