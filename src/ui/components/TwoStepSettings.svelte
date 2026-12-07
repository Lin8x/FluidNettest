<script lang="ts">
  // Two-step sign-in for the server account (approved in mockups/security-linking): set up with an
  // authenticator app, 10 recovery codes, turn off with the password and a code.
  import { sync } from "../../sync/client.svelte";
  import type { TwoFactorSetup } from "../../sync/http";
  import { app } from "../state.svelte";
  import Icon from "./Icon.svelte";
  import QrCode from "./QrCode.svelte";

  let status = $state<{ enabled: boolean; recoveryCodesLeft: number } | null>(null);
  let unsupported = $state(false);
  let setup = $state<TwoFactorSetup | null>(null);
  let code = $state("");
  let password = $state("");
  let codes = $state<string[] | null>(null);
  let mode = $state<"" | "off" | "recovery">("");
  let busy = $state(false);
  let error = $state("");

  $effect(() => {
    if (sync.connected) void refresh();
  });

  async function refresh() {
    try {
      status = await sync.account().twoFactor();
    } catch (e) {
      // Older servers don't have it; anything else (offline) just leaves the section hidden for now.
      unsupported = e instanceof Error && /too old/.test(e.message);
    }
  }

  const groups = (s: string) => s.match(/.{1,4}/g)?.join(" ") ?? s;

  async function run(f: () => Promise<void>) {
    busy = true;
    error = "";
    try {
      await f();
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    } finally {
      busy = false;
    }
  }

  const start = () =>
    run(async () => {
      setup = await sync.account().twoFactorSetup();
    });
  const enable = () =>
    run(async () => {
      codes = (await sync.account().twoFactorEnable(code)).recoveryCodes;
      setup = null;
      code = "";
      await refresh();
    });
  const confirm = () =>
    run(async () => {
      if (mode === "off") {
        await sync.account().twoFactorDisable(password, code);
        app.toast("Two-step sign-in is off");
      } else codes = (await sync.account().twoFactorRecovery(password, code)).recoveryCodes;
      mode = "";
      password = code = "";
      await refresh();
    });

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      app.toast("Copied");
    } catch {
      app.toast("Couldn't copy", "error");
    }
  }
</script>

{#if !unsupported && status}
  <div class="section-title">Two-step sign-in</div>
  <div class="group">
    {#if codes}
      <div class="row col">
        <strong>Save your recovery codes</strong>
        <span class="muted small">If you lose your phone, each code signs you in once. They're stored only as hashes, so they can't be shown again.</span>
        <div class="codes mono">{#each codes as c (c)}<span>{c}</span>{/each}</div>
        <div class="btns"><button class="btn" onclick={() => copy(codes!.join("\n"))}><Icon name="copy" size={15} /> Copy</button><button class="btn primary" onclick={() => (codes = null)}>I've saved them</button></div>
      </div>
    {:else if setup}
      <div class="row col">
        <span class="muted small">Scan this with an authenticator app (Aegis, 2FAS, Google Authenticator, 1Password…), or enter the key.</span>
        <QrCode text={setup.uri} size={176} label="Two-step sign-in QR code" />
        <div class="key mono">{groups(setup.secret)}</div>
        <div class="btns"><button class="btn sm" onclick={() => copy(setup!.secret)}><Icon name="copy" size={14} /> Copy key</button><a class="btn sm" href={setup.uri}>Open in authenticator app</a></div>
        <label class="small muted" for="tfa-code">Then enter the 6-digit code it shows</label>
        <input id="tfa-code" class="field mono" style="width:160px" inputmode="numeric" autocomplete="one-time-code" maxlength="6" bind:value={code} />
        <div class="btns"><button class="btn primary" disabled={busy || code.length !== 6} onclick={enable}>Turn on</button><button class="btn" onclick={() => (setup = null)}>Not now</button></div>
      </div>
    {:else if mode}
      <div class="row col">
        <span class="muted small">{mode === "off" ? "To turn two-step sign-in off, confirm" : "To make new recovery codes, confirm"} with your password and a code from your app (or a recovery code).</span>
        <input class="field" style="width:240px" type="password" placeholder="Password" autocomplete="current-password" bind:value={password} aria-label="Password" />
        <input class="field mono" style="width:160px" placeholder="Code" autocomplete="one-time-code" bind:value={code} aria-label="Code" />
        <div class="btns"><button class="btn {mode === 'off' ? 'danger' : 'primary'}" disabled={busy || !password || !code} onclick={confirm}>{mode === "off" ? "Turn off" : "Make new codes"}</button><button class="btn" onclick={() => (mode = "")}>Cancel</button></div>
      </div>
    {:else if status.enabled}
      <div class="row"><span class="label">Status</span><span class="value">On, with an authenticator app</span></div>
      <div class="row"><span class="label">Recovery codes</span><span class="value">{status.recoveryCodesLeft} of 10 left</span><button class="btn" onclick={() => (mode = "recovery")}>Make new ones</button></div>
      <div class="row"><span class="muted small" style="flex:1">Asked when someone signs in to this account with a password. Linked devices use their own keys and are never asked.</span><button class="btn danger" onclick={() => (mode = "off")}>Turn off</button></div>
    {:else}
      <div class="row"><span class="muted small" style="flex:1">Off. Ask for a code from an authenticator app when someone signs in to this account. Linked devices are never asked.</span><button class="btn primary" disabled={busy} onclick={start}>Set up</button></div>
    {/if}
    {#if error}<div class="row"><span class="error" role="alert">{error}</span></div>{/if}
  </div>
{/if}

<style>
  .col { flex-direction: column; align-items: flex-start; gap: 8px; }
  .key { font-size: 15px; letter-spacing: 0.04em; word-spacing: 6px; background: var(--fill); border-radius: 8px; padding: 8px 12px; }
  .codes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px 18px; background: var(--fill); border-radius: 8px; padding: 10px 14px; }
  .btns { display: flex; flex-wrap: wrap; gap: 8px; }
  .error { color: var(--red); }
</style>
