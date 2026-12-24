<script lang="ts">
  // Settings > General > App icon.
  import { prefs, savePrefs } from "../prefs.svelte";
  import { app } from "../state.svelte";
  import { APP_ICONS, ICON_NOTE, applyAppIcon, iconHost, iconName } from "../icons";
  const host = iconHost();
  let busy = $state(false);

  async function choose(name: string) {
    if (busy || name === prefs.appIcon) return;
    const before = prefs.appIcon;
    prefs.appIcon = name;
    busy = true;
    try {
      await applyAppIcon(name);
      savePrefs();
      app.toast(host === "web" ? `Tab icon changed to ${iconName(name)}` : `App icon changed to ${iconName(name)}`);
    } catch (e) {
      prefs.appIcon = before;
      app.toast(`Couldn't change the icon: ${String((e as Error)?.message ?? e)}`);
    } finally {
      busy = false;
    }
  }
</script>

<div class="card icons">
  <fieldset>
    <legend>App icon</legend>
    <div class="grid">
      {#each APP_ICONS as id (id)}
        <label class:on={prefs.appIcon === id}>
          <input type="radio" name="app-icon" value={id} checked={prefs.appIcon === id} onchange={() => choose(id)} />
          <img src="./icons/app/{id}.png" alt="" width="72" height="72" />
          {iconName(id)}
        </label>
      {/each}
    </div>
  </fieldset>
  <p class="muted note">{ICON_NOTE[host]}</p>
</div>

<style>
  .icons { padding: 12px 16px; }
  fieldset { margin: 0; padding: 0; border: 0; min-width: 0; }
  legend { padding: 0; font-size: 15px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(76px, 1fr)); gap: 4px; margin-top: 8px; }
  label { position: relative; display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 4px 2px 8px; border-radius: 12px; font-size: 13px; cursor: pointer; }
  label.on { background: var(--accent-soft); font-weight: 600; }
  label:focus-within:has(:focus-visible) { outline: 2px solid var(--accent); }
  img { max-width: 100%; height: auto; }
  input { position: absolute; top: 8px; right: 8px; margin: 0; accent-color: var(--accent); }
  label:not(.on) input { opacity: 0; }
  .note { margin: 10px 0 0; font-size: 12px; line-height: 1.45; }
</style>
