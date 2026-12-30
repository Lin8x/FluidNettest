<script lang="ts" module>
  import type { Kind } from "../../core/kinds";
  import type { EntityType } from "../../core/intel";
  const PLATFORMS = ["Facebook", "Instagram", "LinkedIn", "X", "TikTok", "YouTube", "Reddit", "GitHub", "Review site", "Other"];
  const KINDS_OF: [Kind, EntityType][] = [["account", "account"], ["person", "person"], ["email", "email"], ["org", "org"], ["place", "place"], ["vehicle", "vehicle"], ["interest", "interest"], ["doc", "doc"], ["photo", "doc"], ["other", "note"]];
</script>

<script lang="ts">
  // Collect's sheets: its rules, saving something you found, a source, asking to add a name to the
  // scope, and the key for known breaches.
  import { untrack } from "svelte";
  import { listed, staffOf, title, type Item } from "../../core/atlas";
  import { fileKind, fileSize } from "../../core/files";
  import * as I from "../../core/intel";
  import { KINDS, layerOf } from "../../core/kinds";
  import { sha256, uid } from "../../core/project";
  import { atlas } from "../atlas.svelte";
  import { trapFocus } from "../focus";
  import { breachKey, intel } from "../intel.svelte";
  import { session } from "../kept.svelte";
  import { app } from "../state.svelte";
  import Avatar from "./atlas/Avatar.svelte";
  import Icon from "./Icon.svelte";

  const p = $derived(app.project);
  const roe = $derived(p.intelRoe);
  const fresh = () => ({ kind: "account" as Kind, platform: "Facebook", name: "", url: "", of: "", other: "", personal: false, note: "", files: [] as File[], grade: "B2", verified: true });
  const kept = session(app.projectId, "intelsheets", () => ({
    /** The sheet whose fields are filled in. */
    sheetFor: "",
    r: I.defaultRoe(app.project) as I.IntelRoe,
    peopleText: "",
    consentText: "",
    f: fresh(),
    err: "",
    more: false,
    busy: false,
    approvedBy: "",
    checked: null as null | boolean,
    key: "",
  }), { secret: ["key"] });
  // A sheet fills itself in when it opens, not when you come back to it from another tab.
  $effect.pre(() => {
    const id = `${intel.sheet} ${intel.sheetArg ?? ""}`;
    untrack(() => {
      if (kept.sheetFor === id) return;
      kept.sheetFor = id;
      kept.err = "";
      kept.checked = null;
      if (intel.sheet === "roe") {
        kept.r = JSON.parse(JSON.stringify($state.snapshot(p.intelRoe) ?? I.defaultRoe(p)));
        kept.peopleText = kept.r.people.join("\n");
        kept.consentText = kept.r.consent.join("\n");
      } else if (intel.sheet === "capture") {
        const org = atlas.data.items.find((n) => n.kind === "org");
        kept.f = { ...fresh(), of: org?.id ?? "" };
        kept.more = false;
      } else if (intel.sheet === "key") void breachKey.get().then((k) => (kept.key = k));
    });
  });
  function close() {
    intel.sheet = null;
    kept.sheetFor = "";
    kept.key = "";
  }

  // ------------------------------------------------------------ rules

  function saveRoe() {
    if (!kept.r.authorizedBy.trim()) return void (kept.err = "Say who agreed to this.");
    if (kept.r.from && kept.r.to && kept.r.to < kept.r.from) return void (kept.err = "The last day is before the first.");
    kept.r.people = kept.peopleText.split("\n").map((s) => s.trim()).filter(Boolean);
    kept.r.consent = kept.consentText.split("\n").map((s) => s.trim()).filter(Boolean);
    kept.r.at = Date.now();
    p.intelRoe = $state.snapshot(kept.r) as I.IntelRoe;
    I.rescope(p);
    I.log(p, "Collect rules", kept.r.authorizedBy, "saved");
    close();
    app.touch();
    app.toast("Rules saved", "success");
  }
  const toggleCat = (c: I.Category) => (kept.r.categories = kept.r.categories.includes(c) ? kept.r.categories.filter((x) => x !== c) : [...kept.r.categories, c]);
  const lines = (t: string) => t.split("\n").map((s) => s.trim()).filter(Boolean);
  function consent(name: string, on: boolean) {
    kept.consentText = [...lines(kept.consentText).filter((x) => x.toLowerCase() !== name.toLowerCase()), ...(on ? [name] : [])].join("\n");
    // Someone who agreed is also someone the rules cover.
    if (on && !lines(kept.peopleText).some((x) => x.toLowerCase() === name.toLowerCase())) kept.peopleText = [...lines(kept.peopleText), name].join("\n");
  }
  const staff = $derived([...new Set([...lines(kept.peopleText), ...staffOf(atlas.data).filter((n) => !n.gone && n.name).map((n) => n.name)])]);

  // ------------------------------------------------------------ save something you found

  const about = $derived(intel.sheet === "capture" ? (p.intelEntities ?? []).find((e) => e.id === intel.sheetArg) : undefined);
  const isAcc = $derived(!about && kept.f.kind === "account");
  const owner = $derived(atlas.get(kept.f.of));
  const GROUPS: [string, (n: Item) => boolean][] = [["Company", (n) => layerOf(n.kind) === "company"], ["People", (n) => n.kind === "person"], ["Devices", (n) => layerOf(n.kind) === "net"], ["Websites and technology", (n) => layerOf(n.kind) === "web"], ["Accounts, email and files", (n) => layerOf(n.kind) === "social" || ["doc", "photo", "message"].includes(n.kind)]];
  const owners = $derived(GROUPS.map(([l, f]) => [l, listed(atlas.data).filter(f)] as const).filter(([, ns]) => ns.length));
  let input = $state<HTMLInputElement>();
  function addFiles(list: FileList | File[] | null | undefined) {
    for (const f of list ?? []) if (!kept.f.files.some((x) => x.name === f.name && x.size === f.size)) kept.f.files = [...kept.f.files, f];
    if (input) input.value = "";
  }
  async function saveFound() {
    const f = kept.f, name = f.name.trim(), url = f.url.trim(), type = KINDS_OF.find(([k]) => k === f.kind)![1];
    kept.err = "";
    if (about ? !url && !f.note.trim() && !f.files.length : !name && !(isAcc && url)) return void (kept.err = about ? "Add a link, a note or a file first." : isAcc ? "Give its name or link first." : "Give it a name first.");
    if (!about && f.of === "+other" && !f.other.trim()) return void (kept.err = "Say who or what it belongs to, or choose Not sure yet.");
    if (isAcc && f.personal && f.of === "+other") return void (kept.err = "Personal accounts can only be saved for people in the rules who agreed in writing.");
    const person = isAcc && owner?.kind === "person";
    const no = about ? "" : intel.refused(type, { person: person ? owner!.name : undefined, personal: isAcc && f.personal });
    if (no) return void (kept.err = no);
    kept.busy = true;
    try {
      let of = about ? "" : f.of;
      if (of === "+other") {
        const id = uid();
        atlas.change(`${f.other.trim()} added`, (x) => (x.mapItems = [...(x.mapItems ?? []), { id, kind: "other", name: f.other.trim(), created: Date.now() }]), { quiet: true });
        of = id;
      }
      const top = atlas.get(of);
      const id = await intel.capture({
        about: about?.id,
        type,
        label: isAcc && url ? url : name,
        sub: isAcc ? (url ? undefined : f.platform) : f.kind === "photo" ? "Photo" : undefined,
        facts: isAcc && url && name ? [["Shown as", name]] : [],
        url,
        text: f.note.trim(),
        key: "Notes",
        grade: f.grade,
        verified: f.verified,
        files: $state.snapshot(f.files) as File[],
        owner: of || undefined,
        link: isAcc ? (f.personal ? "personal account" : top?.kind === "person" ? "work profile" : top?.kind === "org" ? "company page" : "account of") : "found by you",
        personal: isAcc && f.personal,
      });
      if (id) {
        close();
        if (!about) intel.open(id);
      }
    } catch (e) {
      kept.err = e instanceof Error ? e.message : String(e);
    }
    kept.busy = false;
  }

  // ------------------------------------------------------------ scope and source

  const scopeEnt = $derived(intel.sheet === "scope" ? (p.intelEntities ?? []).find((e) => e.id === intel.sheetArg) : undefined);
  const scopeMsg = $derived(scopeEnt ? `Hello,\n\nWhile mapping ${p.client || p.name}'s public footprint we found ${scopeEnt.label}${scopeEnt.via ? ` (${scopeEnt.via} points to it)` : ""}. It isn't in the current scope${roe?.basis ? ` (${roe.basis})` : ""}.\n\nMay we add it to the test? We'd run the same checks as for your other systems.\n` : "");
  const source = $derived(intel.sheet === "source" ? (p.intelSources ?? []).find((s) => s.id === intel.sheetArg) : undefined);
  const NAMES: Record<string, string> = { roe: "What you're allowed to look for", capture: "Save something you found", source: "Source", scope: "Ask to add to scope", key: "Key for known breaches" };
</script>

<svelte:window onkeydown={(e) => e.key === "Escape" && !app.confirmBox && !app.palette && close()} />

<div class="atlas"><div class="sheet-scrim" role="presentation" onclick={(e) => e.target === e.currentTarget && close()}>
  <div class="sheet card" class:wide2={intel.sheet === "roe" || intel.sheet === "capture"} role="dialog" aria-modal="true" aria-label={NAMES[intel.sheet ?? ""] ?? "Details"} use:trapFocus>
    {#if intel.sheet === "roe"}
      <h2>What you're allowed to look for</h2>
      <p class="muted small">Collect checks these rules before every step, and stays inside the project's scope.</p>
      <label>Who agreed to this<input class="field" bind:value={kept.r.authorizedBy} placeholder="A person, ticket or contract" /></label>
      <label>What it's based on (optional)<input class="field" bind:value={kept.r.basis} placeholder="For example contract section 4" /></label>
      <div class="toolbar-row"><label class="grow">From<input type="date" class="field" bind:value={kept.r.from} /></label><label class="grow">Until<input type="date" class="field" bind:value={kept.r.to} /></label></div>
      <h3>Kinds of information</h3>
      <div class="card flush inner">{#each I.CATEGORIES as c (c.id)}<label class="opt"><span class="txt"><strong>{c.title}</strong><span class="sub">{c.text}</span></span><input type="checkbox" class="switch" checked={kept.r.categories.includes(c.id)} onchange={() => toggleCat(c.id)} /></label>{/each}</div>
      <label>People it covers, one name per line<textarea class="field" rows="3" bind:value={kept.peopleText} placeholder="Staff named on the client's website or filings"></textarea></label>
      {#if kept.r.categories.includes("staffPersonal")}
        <h3>Who agreed in writing to personal accounts?</h3>
        <div class="card flush inner">{#each staff as n (n)}<label class="opt"><span class="txt"><strong>{n}</strong></span><input type="checkbox" class="switch" checked={lines(kept.consentText).some((x) => x.toLowerCase() === n.toLowerCase())} onchange={(e) => consent(n, e.currentTarget.checked)} /></label>{:else}<div class="fact">Name the people it covers first.</div>{/each}</div>
      {/if}
      <label>Delete what was collected this many days after the end<input type="number" min="0" class="field" bind:value={kept.r.retentionDays} /></label>
      <label class="opt"><span class="txt"><strong>Put it in the report</strong></span><input type="checkbox" class="switch" bind:checked={kept.r.inReport} /></label>
      <label class="opt"><span class="txt"><strong>Hide personal data in reports and exports</strong></span><input type="checkbox" class="switch" bind:checked={kept.r.redact} /></label>
      {#if kept.err}<div class="card note err" role="alert"><Icon name="warning" /><div class="grow">{kept.err}</div></div>{/if}
      <div class="actions"><button class="btn" onclick={close}>Cancel</button><button class="btn primary" onclick={saveRoe}>Save</button></div>
    {:else if intel.sheet === "capture"}
      <h2>{about ? `Add to ${about.label}` : "Save something you found"}</h2>
      {#if !about}
        <div class="addgrid">{#each KINDS_OF as [k] (k)}<button class:on={kept.f.kind === k} aria-pressed={kept.f.kind === k} onclick={() => { kept.f.kind = k; kept.err = ""; }}><Avatar kind={k} size={40} /><span>{KINDS[k].label}</span></button>{/each}</div>
        {#if isAcc}<label>Where<select class="field" bind:value={kept.f.platform}>{#each PLATFORMS as x (x)}<option>{x}</option>{/each}</select></label>{/if}
        <label>{isAcc ? "Account name" : "Name"}<input class="field" bind:value={kept.f.name} placeholder={isAcc ? "@name" : KINDS[kept.f.kind].label} /></label>
      {/if}
      <label>Link (optional)<input class="field" bind:value={kept.f.url} placeholder="https://" inputmode="url" autocapitalize="off" /></label>
      {#if !about}
        <label>Belongs to<select class="field" bind:value={kept.f.of}>{#each owners as [l, ns] (l)}<optgroup label={l}>{#each ns as n (n.id)}<option value={n.id}>{title(n)}</option>{/each}</optgroup>{/each}<optgroup label="Other"><option value="+other">Someone or something else…</option><option value="">Not sure yet</option></optgroup></select></label>
        {#if kept.f.of === "+other"}<label>Who or what is it?<input class="field" bind:value={kept.f.other} placeholder="A supplier, a former employee, a project…" /></label>{/if}
        {#if isAcc && (owner?.kind === "person" || kept.f.of === "+other")}<label class="opt"><span class="txt"><strong>It's their personal account</strong><span class="sub">Not used for work</span></span><input class="switch" type="checkbox" bind:checked={kept.f.personal} /></label>{/if}
      {/if}
      <span class="lbl">Files (optional)</span>
      {#if kept.f.files.length}<div class="card flush inner">{#each kept.f.files as f, i (f.name + f.size)}{@const k = fileKind(f.name, f.type)}<div class="list-row"><span class="ticon sm"><Icon name={k.icon} size={16} /></span><span class="txt"><strong>{f.name}</strong><span class="sub">{k.label} · {fileSize(f.size)}</span></span><button class="icon-btn" aria-label="Remove {f.name}" onclick={() => (kept.f.files = kept.f.files.filter((_, j) => j !== i))}><Icon name="close" size={16} /></button></div>{/each}</div>{/if}
      <input type="file" multiple hidden bind:this={input} onchange={(e) => addFiles(e.currentTarget.files)} />
      <button class="btn" onclick={() => input?.click()}><Icon name="plus" size={16} /> Add photos or files</button>
      <span class="muted small">Photos, screenshots, video, sound, emails, documents or any other file.{kept.f.files.some((f) => f.size > 512 * 1024) ? " Files over 512 KB stay on this device only." : ""}</span>
      <label>Notes (optional)<textarea class="field" rows="3" bind:value={kept.f.note} placeholder="Where you found it, and why it matters"></textarea></label>
      <button class="sec-btn" aria-expanded={kept.more} onclick={() => (kept.more = !kept.more)}><Icon name={kept.more ? "chevronDown" : "chevronRight"} size={16} /> How sure is it?</button>
      {#if kept.more}
        <label>How good is the source?<select class="field" bind:value={kept.f.grade}><option value="A1">Reliable and confirmed (A1)</option><option value="B2">Usually reliable, probably true (B2)</option><option value="C3">Fairly reliable, possibly true (C3)</option><option value="D4">Not usually reliable, doubtful (D4)</option><option value="F6">Can't judge (F6)</option></select></label>
        <label class="opt"><span class="txt"><strong>I checked it myself</strong></span><input type="checkbox" class="switch" bind:checked={kept.f.verified} /></label>
      {/if}
      {#if kept.err}<div class="card note err" role="alert"><Icon name="warning" /><div class="grow">{kept.err}</div></div>{/if}
      <div class="actions"><button class="btn" onclick={close}>Cancel</button><button class="btn primary" disabled={kept.busy} onclick={saveFound}>{#if kept.busy}<span class="spinner"></span>{/if} Save</button></div>
    {:else if intel.sheet === "source" && source}
      <h2>Source</h2>
      <dl class="kv">
        <dt>What</dt><dd>{source.name}</dd>
        {#if source.url}<dt>Where</dt><dd class="mono small">{source.url}</dd>{/if}
        <dt>How</dt><dd>{source.collector} · {source.mode}</dd>
        <dt>Saved</dt><dd>{new Date(source.at).toLocaleString()}</dd>
        <dt>Grade</dt><dd>{source.grade}: reliability {source.grade[0]} (A reliable to F can't judge), credibility {source.grade[1]} (1 confirmed to 6 can't judge)</dd>
        <dt>SHA-256</dt><dd class="mono small" style="overflow-wrap:anywhere">{source.sha256}</dd>
      </dl>
      <pre class="out">{source.copy}</pre>
      {#if kept.checked !== null}<div class="card note {kept.checked ? 'info' : 'err'}"><Icon name={kept.checked ? "check" : "warning"} /><div>{kept.checked ? "Unchanged since it was saved." : "Changed since it was saved."}</div></div>{/if}
      <div class="actions">
        <button class="btn" onclick={async () => (kept.checked = (await sha256(source!.copy)) === source!.sha256)}>Check it's unchanged</button>
        <select class="field" style="max-width:100px" aria-label="Grade" value={source.grade} onchange={(e) => { source.grade = e.currentTarget.value; I.log(p, "Regrade", source.name, source.grade); app.touch(); }}>{#each ["A1", "A2", "B2", "B3", "C3", "D4", "F6"] as g (g)}<option>{g}</option>{/each}</select>
        <button class="btn primary" onclick={close}>Done</button>
      </div>
    {:else if intel.sheet === "scope" && scopeEnt}
      <h2>Ask to add to scope</h2>
      <p class="muted small">{scopeEnt.label} isn't in this project's scope. Send this to the person who agreed to the test, then add it once they say yes.</p>
      <textarea class="field" rows="8" readonly value={scopeMsg} aria-label="Message to send"></textarea>
      <label>Who agreed<input class="field" bind:value={kept.approvedBy} placeholder={roe?.authorizedBy} /></label>
      <div class="actions">
        <button class="btn" onclick={() => { void navigator.clipboard?.writeText(scopeMsg); app.toast("Copied", "success"); }}>Copy text</button>
        <button class="btn primary" disabled={!kept.approvedBy.trim()} onclick={() => { const e = scopeEnt!; intel.addToScope(e, kept.approvedBy.trim()); kept.approvedBy = ""; close(); app.toast(`${e.label} added to scope`, "success"); }}>They agreed: add to scope</button>
      </div>
    {:else if intel.sheet === "key"}
      <h2>Key for known breaches</h2>
      <p class="muted small">This asks Have I Been Pwned, which only answers for domains verified to your key on haveibeenpwned.com. That also proves the domain is yours to look at. The key is kept in the encrypted credentials vault.</p>
      <input class="field" type="password" bind:value={kept.key} autocomplete="off" aria-label="API key" />
      <div class="actions"><button class="btn" onclick={close}>Cancel</button><button class="btn primary" onclick={async () => { await breachKey.set(kept.key.trim()); close(); app.toast("Key saved", "success"); }}>Save</button></div>
    {:else}
      <h2>Not here anymore</h2><p class="muted small">It was deleted, or belongs to another project.</p><div class="actions"><button class="btn primary" onclick={close}>Done</button></div>
    {/if}
  </div>
</div></div>
