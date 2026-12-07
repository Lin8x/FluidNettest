<script lang="ts">
  // The lock screen (approved in mockups/security-linking): a number pad for a PIN on touch screens,
  // a field otherwise, tries left, growing waits, the erase warning and "Forgot your PIN?".
  import { onDestroy } from "svelte";
  import { WARN_FROM, WIPE_AT } from "../../lock/lock";
  import { appLock, lockUi } from "../lock.svelte";
  import Icon from "./Icon.svelte";

  const touch = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches;
  const cfg = $derived(lockUi.config);
  const pin = $derived(cfg?.kind === "pin");
  const name = $derived(pin ? "PIN" : "password");
  let entry = $state("");
  let busy = $state(false);
  let message = $state("");
  let shake = $state(false);
  let now = $state(Date.now());
  let forgot = $state(false);
  let words = $state("");
  let wordsError = $state("");
  const timer = setInterval(() => (now = Date.now()), 1000);
  onDestroy(() => clearInterval(timer));

  const until = $derived((void lockUi.version, cfg?.until ?? 0));
  const waitS = $derived(Math.max(0, Math.ceil((until - now) / 1000)));
  const wrong = $derived(cfg?.wrong ?? 0);
  const note = $derived.by(() => {
    if (waitS) return `Too many wrong tries. Try again in ${waitS >= 60 ? Math.ceil(waitS / 60) + " min" : waitS + " s"}.`;
    if (cfg?.wipe && wrong >= WARN_FROM - 1) {
      const left = WIPE_AT - wrong;
      return `${left} ${left === 1 ? "try" : "tries"} before FluidNettest erases its data on this device`;
    }
    if (wrong) {
      const left = 5 - (wrong % 5);
      return `${message || `Wrong ${name}.`} ${left} ${left === 1 ? "try" : "tries"} before a wait.`;
    }
    return "";
  });

  async function submit() {
    if (busy || waitS || !entry) return;
    busy = true;
    const r = await appLock.unlock(entry);
    busy = false;
    entry = "";
    if (r.ok) return lockUi.unlocked();
    lockUi.changed();
    now = Date.now();
    if (r.wiped) location.reload();
    shake = true;
    setTimeout(() => (shake = false), 400);
  }

  function key(d: string) {
    if (busy || waitS || entry.length >= 12) return;
    entry += d;
  }

  async function recover() {
    wordsError = "";
    busy = true;
    const ok = await appLock.recover(words);
    busy = false;
    if (!ok) {
      wordsError = "Those words don't match. Check each one; the order matters.";
      return;
    }
    words = "";
    forgot = false;
    lockUi.unlocked();
    lockUi.mustChoose = true;
  }

  function onKey(e: KeyboardEvent) {
    if (forgot) return;
    if (touch && pin && /^\d$/.test(e.key)) key(e.key);
    else if (touch && pin && e.key === "Backspace") entry = entry.slice(0, -1);
    else if (e.key === "Enter") void submit();
  }
</script>

<svelte:window onkeydown={onKey} />

<div class="lock" role="dialog" aria-modal="true" aria-label="FluidNettest is locked">
  <span class="logo"><Icon name="radar" size={32} /></span>
  <h1>FluidNettest is locked</h1>
  {#if forgot}
    <p class="muted">Enter your 12 recovery words to unlock, then choose a new {name}.</p>
    <textarea class="field mono" rows="3" bind:value={words} aria-label="Recovery words" autocomplete="off" spellcheck="false"></textarea>
    {#if wordsError}<span class="err" role="alert">{wordsError}</span>{/if}
    <div class="btns"><button class="btn primary" disabled={busy} onclick={recover}>{busy ? "Checking…" : "Unlock"}</button><button class="btn" onclick={() => (forgot = false)}>Back</button></div>
    <p class="muted small">No recovery words? Erasing FluidNettest's data on this device (in your system's app settings) lets you start over and restore from a backup or sync. Your server and backups aren't touched.</p>
  {:else}
    <span class="muted">Enter your {name}</span>
    {#if pin && touch}
      <div class="dots" class:shake aria-label="{entry.length} digits typed">
        {#each Array.from({ length: Math.max(4, entry.length) }) as _, i (i)}<span class:on={i < entry.length}></span>{/each}
      </div>
      {#if note}<span class="tries" class:warn={waitS || (cfg?.wipe && wrong >= WARN_FROM - 1)} role="status">{note}</span>{/if}
      <div class="pad">
        {#each ["1", "2", "3", "4", "5", "6", "7", "8", "9"] as d (d)}<button disabled={!!waitS || busy} onclick={() => key(d)}>{d}</button>{/each}
        <button class="txt" disabled={!entry || !!waitS || busy} onclick={submit}>{busy ? "…" : "OK"}</button>
        <button disabled={!!waitS || busy} onclick={() => key("0")}>0</button>
        <button class="txt" aria-label="Delete" onclick={() => (entry = entry.slice(0, -1))}><Icon name="chevronLeft" size={26} /></button>
      </div>
    {:else}
      <!-- svelte-ignore a11y_autofocus -->
      <input class="field" class:shake type="password" bind:value={entry} maxlength={pin ? 12 : 64} inputmode={pin ? "numeric" : "text"} autocomplete="current-password" aria-label={name} disabled={!!waitS} autofocus />
      <span class="counter">{pin ? `${entry.length} / 12 digits` : `${[...entry].length} / 64 characters`}</span>
      {#if note}<span class="tries" class:warn={waitS || (cfg?.wipe && wrong >= WARN_FROM - 1)} role="status">{note}</span>{/if}
      <button class="btn primary" disabled={!entry || !!waitS || busy} onclick={submit}>{busy ? "Checking…" : "Unlock"}</button>
    {/if}
    <button class="btn plain sm" onclick={() => (forgot = true)}>Forgot your {name}?</button>
  {/if}
</div>

<style>
  .lock { position: fixed; inset: 0; z-index: 1000; background: var(--canvas); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; padding: 24px; text-align: center; padding-top: max(24px, env(safe-area-inset-top)); }
  .logo { width: 56px; height: 56px; border-radius: 16px; background: linear-gradient(135deg, #0a84ff, #30b0c7); color: #fff; display: grid; place-items: center; }
  h1 { font-family: var(--font-display); font-size: 22px; margin: 0; }
  .field { max-width: 320px; }
  textarea.field { max-width: 420px; padding: 10px; min-height: 84px; }
  .counter { font-size: 12px; color: var(--secondary); }
  .tries { font-size: 13px; color: var(--secondary); max-width: 320px; }
  .tries.warn { color: var(--red); font-weight: 600; }
  .err { color: var(--red); font-size: 13px; }
  .btns { display: flex; gap: 8px; }
  .dots { display: flex; gap: 12px; min-height: 16px; }
  .dots span { width: 13px; height: 13px; border-radius: 50%; border: 1.5px solid var(--label); }
  .dots span.on { background: var(--label); }
  .shake { animation: shake 0.35s; }
  @keyframes shake { 20%, 60% { transform: translateX(-8px); } 40%, 80% { transform: translateX(8px); } }
  @media (prefers-reduced-motion: reduce) { .shake { animation: none; } }
  .pad { display: grid; grid-template-columns: repeat(3, 76px); gap: 14px; margin-top: 6px; }
  .pad button { width: 76px; height: 76px; border-radius: 50%; border: 0; background: var(--fill); color: var(--label); font: 400 28px var(--font); cursor: pointer; display: grid; place-items: center; }
  .pad button:active { background: var(--fill-strong); }
  .pad button.txt { background: transparent; font-size: 15px; color: var(--accent); }
  .pad button:disabled { opacity: 0.35; cursor: default; }
</style>
