<script lang="ts">
  // "Link another device" (approved in mockups/security-linking): a one-time pairing code, valid for
  // 10 minutes, plus the address to type on the other device.
  import { onDestroy } from "svelte";
  import { sync } from "../../sync/client.svelte";
  import { app } from "../state.svelte";
  import Icon from "./Icon.svelte";
  import QrCode from "./QrCode.svelte";
  import { pairLink } from "../../core/pairlink";

  let { onLinked }: { onLinked?: () => void } = $props();
  let pairing = $state<{ code: string; expires: number } | null>(null);
  let busy = $state(false);
  let error = $state("");
  let now = $state(Date.now());
  const timer = setInterval(() => (now = Date.now()), 1000);
  onDestroy(() => clearInterval(timer));

  const left = $derived(pairing ? Math.max(0, pairing.expires * 1000 - now) : 0);
  const mmss = $derived(`${Math.floor(left / 60000)}:${String(Math.floor((left % 60000) / 1000)).padStart(2, "0")}`);

  async function make() {
    busy = true;
    error = "";
    try {
      pairing = await sync.account().createPairing();
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    } finally {
      busy = false;
    }
  }

  async function copy(label: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      app.toast(`${label} copied`);
    } catch {
      app.toast("Couldn't copy", "error");
    }
  }

  function done() {
    pairing = null;
    onLinked?.();
  }
</script>

{#if !pairing}
  <div class="row"><span class="muted small">Link a phone, computer or browser to this account. It gets its own key, so linking it never signs out another device.</span><button class="btn" disabled={busy} onclick={make}><Icon name="plus" size={15} /> Link another device</button></div>
  {#if error}<p class="error" role="alert">{error}</p>{/if}
{:else}
  <div class="pair card">
    {#if left}<QrCode text={pairLink({ server: sync.saved?.server ?? "", code: pairing.code })} label="Pairing QR code" />{/if}
    <strong>On the other device</strong>
    <ol class="small">
      <li>Open FluidNettest › Settings › Agent and sync</li>
      <li>Choose <b>Use a pairing code</b>, then scan this QR code, or type the address and code</li>
      <li>Enter the same sync passphrase you use here</li>
    </ol>
    <div class="kv"><span class="k">Address</span><span class="v mono">{sync.saved?.server}</span><button class="btn sm" onclick={() => copy("Address", sync.saved?.server ?? "")} aria-label="Copy address"><Icon name="copy" size={14} /></button></div>
    <div class="kv"><span class="k">Pairing code</span><span class="v mono code">{left ? pairing.code : "Expired"}</span>{#if left}<button class="btn sm" onclick={() => copy("Code", pairing!.code)} aria-label="Copy pairing code"><Icon name="copy" size={14} /></button>{/if}</div>
    <span class="muted small">{left ? `Works once, for ${mmss} more.` : "This code expired."}</span>
    <div class="btns">{#if !left}<button class="btn" onclick={make}>New code</button>{/if}<button class="btn primary" onclick={done}>Done</button></div>
  </div>
{/if}

<style>
  .pair { display: flex; flex-direction: column; gap: 8px; }
  ol { margin: 0; padding-left: 18px; color: var(--secondary); }
  .kv { display: flex; align-items: center; gap: 10px; }
  .kv .k { width: 96px; color: var(--secondary); font-size: 13px; }
  .kv .v { flex: 1; overflow-wrap: anywhere; }
  .code { font-size: 22px; font-weight: 700; letter-spacing: 0.06em; }
  .btns { display: flex; gap: 8px; }
  .error { color: var(--red); margin: 4px 0 0; }
</style>
