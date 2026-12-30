// The Update button of the map: finds devices again, and says what changed.

import { listed } from "../core/atlas";
import { atlas } from "./atlas.svelte";
import { settled } from "./knowledge.svelte";
import { discoverState, findDevices } from "./netactions.svelte";
import { app } from "./state.svelte";

export const updating = () => discoverState.busy;
export async function updateAll() {
  if (updating()) return;
  const project = app.projectId, before = new Set(listed(atlas.data).map((n) => n.id));
  const ok = await findDevices("", project, true);
  await settled();
  if (!ok || project !== app.projectId) return;
  const n = listed(atlas.data).filter((x) => !before.has(x.id)).length;
  app.toast(n ? `${n} new item${n === 1 ? "" : "s"} added. Your changes stayed.` : "Nothing new. Your changes stayed.", n ? "success" : "info");
}
