<script lang="ts">
  // Settings › Security and privacy › App lock (approved in mockups/security-linking).
  import { rules, type LockAfter, type LockKind } from "../../lock/lock";
  import { appLock, lockUi } from "../lock.svelte";
  import { app } from "../state.svelte";
  import StrengthMeter from "./StrengthMeter.svelte";
  import Icon from "./Icon.svelte";

  type Step = { kind: LockKind; stage: "enter" | "confirm" | "words"; first: string; value: string; error: string; words: string[] };
  let step = $state<Step | null>(null);
  let busy = $state(false);
  let shownWords = $state<string[] | null>(null);

  const cfg = $derived(lockUi.config);
  const on = $derived(!!cfg);
  const name = (k: LockKind) => (k === "pin" ? "PIN" : "password");
  const check = $derived(step ? rules(step.kind, step.value) : null);

  $effect(() => {
    if (lockUi.mustChoose && !step) {
      lockUi.mustChoose = false;
      begin(cfg?.kind ?? "pin");
    }
  });

  function begin(kind: LockKind) {
    step = { kind, stage: "enter", first: "", value: "", error: "", words: [] };
  }

  async function next() {
    if (!step || busy) return;
    if (step.stage === "enter") {
      if (!check?.ok) return;
      step.first = step.value;
      step.value = "";
      step.stage = "confirm";
      return;
    }
    if (step.stage === "confirm") {
      if (step.value !== step.first) {
        step.error = `They don't match. Type the ${name(step.kind)} again.`;
        step.value = "";
        return;
      }
      busy = true;
      try {
        const wasOn = appLock.enabled;
        if (wasOn) {
          await appLock.change(step.kind, step.first);
          lockUi.changed();
          app.toast(`${name(step.kind)[0].toUpperCase() + name(step.kind).slice(1)} saved`, "success");
          step = null;
        } else {
          step.words = await appLock.enable(step.kind, step.first);
          step.stage = "words";
          lockUi.changed();
          await app.save(); // re-saves the workspace under the lock
          await lockUi.reseal();
        }
      } catch (e) {
        if (step) step.error = e instanceof Error ? e.message : String(e);
      } finally {
        busy = false;
        if (step) step.first = "";
      }
    }
  }

  function done() {
    step = null;
    app.toast("App lock is on", "success");
  }

  async function turnOff() {
    if (!(await app.confirm("Turn off the app lock?", "Anyone who can open this device can then open your projects. They stay encrypted with this device's key.", "Turn off", "Cancel", true))) return;
    await lockUi.reseal(); // read them while the key is still here
    appLock.disable();
    lockUi.changed();
    await app.save();
    await lockUi.reseal();
    app.toast("App lock is off");
  }

  async function showWords() {
    if (!(await app.confirm("Make new recovery words?", "The words you saved before stop working. Write the new ones down.", "Make new words"))) return;
    shownWords = await appLock.newRecoveryWords();
    lockUi.changed();
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      app.toast("Copied. Paste them somewhere safe, then clear your clipboard.");
    } catch {
      app.toast("Couldn't copy. Write them down instead.", "error");
    }
  }
</script>

{#if step}
  <div class="card form">
    {#if step.stage === "words"}
      <h3>Save your recovery words</h3>
      <p class="muted">If you forget your {name(step.kind)}, these 12 words are the only other way into your projects on this device. Write them down and keep them somewhere safe.</p>
      <ol class="words">{#each step.words as w (w)}<li>{w}</li>{/each}</ol>
      <div class="btns"><button class="btn" onclick={() => copy(step!.words.join(" "))}><Icon name="copy" size={15} /> Copy</button><button class="btn primary" onclick={done}>I've saved them</button></div>
    {:else}
      <h3>{step.stage === "confirm" ? `Type your ${name(step.kind)} again` : `${on ? "New" : "Choose a"} ${name(step.kind)}`}</h3>
      <p class="muted small">{step.stage === "confirm" ? "So a typo doesn't lock you out." : step.kind === "pin" ? "4 to 12 digits. Avoid birthdays and repeats like 1111." : "12 to 64 characters. A few unrelated words with a number or symbol works well."}{on && step.stage === "enter" ? ` Your current ${name(cfg!.kind)} keeps working until you save this one.` : ""}</p>
      <!-- svelte-ignore a11y_autofocus -->
      <input class="field mono" type="password" autofocus bind:value={step.value} oninput={() => step && (step.error = "", step.kind === "pin" && (step.value = step.value.replace(/\D/g, "")))} onkeydown={(e) => e.key === "Enter" && next()} maxlength={check?.max} inputmode={step.kind === "pin" ? "numeric" : "text"} autocomplete="new-password" aria-label={name(step.kind)} />
      <div class="counter"><span>{check?.count}</span>{#if step.stage === "enter"}<span class:need={!!check?.need} class:met={check?.ok}>{check?.need || (check?.ok ? "Long enough" : "")}</span>{/if}</div>
      {#if step.stage === "enter" && step.kind === "password"}<StrengthMeter value={step.value} />{/if}
      {#if step.stage === "enter" && check?.weak}<span class="warn small">It's allowed, but easy to guess. Mix in other words, numbers or symbols.</span>{/if}
      {#if step.error}<span class="err" role="alert">{step.error}</span>{/if}
      <div class="btns"><button class="btn primary" disabled={busy || (step.stage === "enter" ? !check?.ok : !step.value)} onclick={next}>{busy ? "Saving…" : step.stage === "confirm" ? "Save" : "Next"}</button><button class="btn" onclick={() => (step = null)}>Cancel</button></div>
    {/if}
  </div>
{:else}
  <div class="card flush">
    <div class="opt"><span class="txt"><span>Lock FluidNettest</span><span class="sub">{on ? `Asks for your ${name(cfg!.kind)}` : "Anyone who can open this device can open your projects"}</span></span><input type="checkbox" class="switch" checked={on} onclick={(e) => { e.preventDefault(); on ? turnOff() : begin("pin"); }} aria-label="Lock FluidNettest" /></div>
    {#if on && cfg}
      <div class="opt"><span class="txt"><span>Unlock with</span><span class="sub">{cfg.kind === "pin" ? "4 to 12 digits" : "12 to 64 letters, numbers and symbols"}</span></span>
        <div class="seg" role="group" aria-label="Unlock with">{#each [["pin", "PIN"], ["password", "Password"]] as [k, l] (k)}<button class:on={cfg.kind === k} onclick={() => cfg.kind !== k && begin(k as LockKind)}>{l}</button>{/each}</div></div>
      <button class="list-row" onclick={() => begin(cfg.kind)}><span class="txt"><strong>Change {name(cfg.kind)}</strong><span class="sub">Your current {name(cfg.kind)} keeps working until you save a new one</span></span><Icon name="chevronRight" size={16} /></button>
      <div class="opt"><label class="txt" for="lock-after"><span>Lock</span><span class="sub">When you leave the app</span></label>
        <select id="lock-after" class="field" value={cfg.after} onchange={(e) => lockUi.setAfter((e.currentTarget as HTMLSelectElement).value as LockAfter)}>
          <option value="0">Right away</option><option value="1">After 1 minute</option><option value="5">After 5 minutes</option><option value="start">Only when the app starts</option>
        </select></div>
      <div class="opt"><span class="txt"><span>Erase app data after 10 wrong tries</span><span class="sub">Off by default. Warns from the 7th try. Backups on your server or other destinations aren't touched</span></span><input type="checkbox" class="switch" checked={cfg.wipe} onchange={(e) => lockUi.setWipe((e.currentTarget as HTMLInputElement).checked)} aria-label="Erase app data after 10 wrong tries" /></div>
    {/if}
  </div>
  {#if on && cfg}
    <div class="card flush"><div class="list-row static"><Icon name="key" size={18} /><span class="txt"><strong>Recovery words</strong><span class="sub">12 words that unlock your data if you forget your {name(cfg.kind)}</span></span><button class="btn sm" onclick={showWords}>Make new ones</button></div></div>
    {#if shownWords}
      <div class="card form"><ol class="words">{#each shownWords as w (w)}<li>{w}</li>{/each}</ol><div class="btns"><button class="btn" onclick={() => copy(shownWords!.join(" "))}><Icon name="copy" size={15} /> Copy</button><button class="btn primary" onclick={() => (shownWords = null)}>I've saved them</button></div></div>
    {/if}
    <div class="btns"><button class="btn" onclick={() => lockUi.lockNow()}><Icon name="lock" size={15} /> Lock now</button></div>
  {/if}
{/if}

<style>
  .form { display: flex; flex-direction: column; gap: 10px; }
  h3 { margin: 0; font-size: 16px; }
  .opt { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 52px; padding: 6px 16px; border-bottom: 0.5px solid var(--separator); }
  .opt:last-child { border-bottom: 0; }
  .opt .txt { display: flex; flex-direction: column; gap: 1px; }
  .opt .sub { font-size: 12px; color: var(--secondary); }
  .opt select { width: auto; }
  .seg { display: inline-flex; background: var(--fill); border-radius: 8px; padding: 2px; }
  .seg button { border: 0; background: transparent; padding: 4px 12px; border-radius: 6px; font: inherit; font-size: 13px; color: var(--label); cursor: pointer; }
  .seg button.on { background: var(--elevated); box-shadow: var(--shadow-sm); font-weight: 600; }
  .list-row.static { cursor: default; }
  .counter { display: flex; justify-content: space-between; font-size: 12px; color: var(--secondary); }
  .need { color: var(--orange-text, #a8480b); }
  .met { color: var(--green-text, #1b7a3a); }
  .warn { color: var(--orange-text, #a8480b); }
  .err { color: var(--red); font-size: 13px; }
  .btns { display: flex; flex-wrap: wrap; gap: 8px; }
  .words { display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 6px 14px; margin: 0; padding: 12px 16px 12px 36px; background: var(--fill); border-radius: 10px; font-family: var(--mono); font-size: 14px; }
</style>
