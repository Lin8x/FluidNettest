<script lang="ts" module>
  import SchedCard from "../components/atlas/SchedCard.svelte";
  import type { Packet } from "../../core/pcap";
  // Kept while the app is open, so switching tabs doesn't lose the capture.
  const cap = $state<{ name: string; packets: Packet[]; filter: string; sel: number | null; view: "packets" | "talks" | "protos" }>({ name: "", packets: [], filter: "", sel: null, view: "packets" });
  // A live capture, kept running while you look at other tabs.
  const live = $state<{ id: string | null; running: boolean; next: number; start: number; iface: string; error: string; dropped: number; run: string }>({ run: "", id: null, running: false, next: 0, start: 0, iface: "", error: "", dropped: 0 });
  let timer: ReturnType<typeof setInterval> | null = null;
</script>

<script lang="ts">
  // Packet capture and inspection, built into the app: open a .pcap or .pcapng file, filter it
  // like Wireshark, see every layer decoded with its bytes, follow a stream, and turn what's
  // worth a look into findings.
  import { app } from "../state.svelte";
  import { compileFilter, conversations, decode, decodeAll, followStream, hexDump, protocolStats, writePcap, PcapError } from "../../core/pcap";
  import { endRun, startRun } from "../runs.svelte";
  import { runTool, where } from "../../core/api";
  import { exportBytes, isTauri } from "../platform";
  import { atlas } from "../atlas.svelte";
  import { learnTraffic } from "../knowledge.svelte";
  import { find } from "../runs.svelte";
  import { isIOS, isMobileApp } from "../mobile";
  import Icon from "../components/Icon.svelte";

  const handed = app.take("capture");
  if (handed) cap.filter = `ip.addr == ${handed}`;

  const platform = isMobileApp ? (isIOS ? "ios" : "android") : isTauri ? "desktop" : "browser";
  const SOURCE: Record<string, string> = {
    android: "This phone's apps, through Android's VPN slot. No root needed. Android shows a key icon while it runs; FluidNettest's own traffic isn't included.",
    ios: "iOS doesn't let apps capture packets, so live capture runs on your Agent's network interface.",
    desktop: "Your Wi‑Fi or Ethernet adapter, captured by FluidNettest itself.",
    browser: "A browser can't capture packets, so live capture runs on your Agent's network interface.",
  };
  const FILTERS: [string, string][] = [["", "All"], ["dns", "DNS"], ["tls || quic", "Encrypted"], ["telnet || http || ftp || mqtt || pop3 || imap", "Clear text"], ["http", "HTTP"], ["arp", "ARP"]];
  const PROTO_COLOR: Record<string, string> = { DNS: "#5ac8fa", mDNS: "#5ac8fa", TCP: "#8e8e93", UDP: "#8e8e93", TLS: "#34c759", QUIC: "#30b0c7", HTTP: "#ff9500", Telnet: "#ff3b30", FTP: "#ff3b30", MQTT: "#af52de", ARP: "#a2845e", ICMP: "#5856d6", ICMPv6: "#5856d6" };

  let busy = $state(false);
  // Where live capture runs: this app (desktop), or the Agent (browser, and when this system can't).
  const engine = where("capture_start");
  const canLive = engine === "native" ? platform === "desktop" || platform === "android" : engine === "agent";
  let ifaces = $state<{ name: string; addresses: string[] }[]>([]);
  let iface = $state("");
  let allowing = $state(false);
  $effect(() => {
    if (canLive && !ifaces.length) runTool<{ name: string; addresses: string[] }[]>("capture_interfaces", {}).then((l) => (ifaces = l.filter((i) => i.name !== "lo"))).catch(() => {});
  });

  const hexBytes = (h: string) => {
    const b = new Uint8Array(h.length / 2);
    for (let i = 0; i < b.length; i++) b[i] = parseInt(h.substr(i * 2, 2), 16);
    return b;
  };

  /** What stands out is kept with the project, and shown in Unusual traffic. */
  const said = (n: number) => n && app.toast(`${n} sign${n === 1 ? "" : "s"} of unusual traffic`, "info", { label: "Look", run: () => atlas.open({ k: "traffic" }) });

  let polling = false;
  async function pollOnce() {
    if (!live.id || polling) return;
    polling = true;
    try {
      const r = await runTool<{ frames: { t: number; len: number; data: string }[]; next: number; running: boolean; error: string | null; dropped: number }>("capture_poll", { id: live.id, since: live.next });
      if (!live.start && r.frames.length) live.start = r.frames[0].t;
      const base = cap.packets.length;
      const add = r.frames.map((f, i) => decode({ time: f.t, link: 1, data: hexBytes(f.data), len: f.len }, base + i + 1, live.start));
      if (add.length) cap.packets = cap.packets.concat(add);
      live.next = r.next;
      live.dropped = r.dropped;
      if (r.error) live.error = r.error;
      if (!r.running && r.next >= live.next && !r.frames.length) finish();
    } catch (e) {
      live.error = String(e instanceof Error ? e.message : e);
      finish();
    } finally {
      polling = false;
    }
  }

  function finish() {
    if (timer) clearInterval(timer);
    timer = null;
    live.running = false;
    // Packets can hold anything that crossed the network, so History only says how many there were.
    const project = live.run && find(live.run)?.project;
    if (project) said(learnTraffic(project, cap.packets, engine === "native").length);
    if (live.run) live.error && !cap.packets.length ? endRun(live.run, "fail", live.error) : endRun(live.run, "ok", `${cap.packets.length} packets captured`);
    live.run = "";
    if (live.id) void runTool("capture_close", { id: live.id }).catch(() => {});
    live.id = null;
  }

  async function startLive() {
    live.error = "";
    try {
      const r = await runTool<{ id: string; iface: string }>("capture_start", { iface });
      cap.packets = [];
      cap.sel = null;
      cap.name = `Live capture on ${r.iface}${engine === "agent" ? " (Agent)" : ""}`;
      Object.assign(live, { id: r.id, running: true, next: 0, start: 0, iface: r.iface, dropped: 0, run: startRun(app.projectId, { tool: "capture", target: r.iface }) });
      timer = setInterval(pollOnce, 1000);
    } catch (e) {
      live.error = String(e instanceof Error ? e.message : e);
    }
  }

  async function stopLive() {
    if (!live.id) return;
    if (timer) clearInterval(timer);
    timer = null;
    await runTool("capture_stop", { id: live.id }).catch(() => {});
    await pollOnce();
    // Drain what's left, then free it.
    for (let i = 0; i < 50 && live.id; i++) {
      const before = live.next;
      await pollOnce();
      if (live.next === before) break;
    }
    finish();
  }

  async function allow() {
    allowing = true;
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      app.toast(await invoke<string>("capture_allow"), "success");
      live.error = "";
    } catch (e) {
      app.toast(String(e), "error");
    } finally {
      allowing = false;
    }
  }

  async function exportPcap() {
    const bytes = writePcap(cap.packets.map((p) => ({ time: p.time, data: p.bytes })));
    const name = `capture-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.pcap`;
    await exportBytes(bytes, name, "application/vnd.tcpdump.pcap");
  }
  let input = $state<HTMLInputElement>();
  let follow = $state<string | null>(null);

  const filterFn = $derived.by(() => {
    try {
      return { fn: compileFilter(cap.filter), error: "" };
    } catch (e) {
      return { fn: () => true, error: e instanceof PcapError ? e.message : String(e) };
    }
  });
  const shown = $derived(filterFn.error ? cap.packets : cap.packets.filter(filterFn.fn));
  const sel = $derived(cap.packets.find((p) => p.no === cap.sel));
  const warnings = $derived(cap.packets.filter((p) => p.warn));
  const talks = $derived(conversations(cap.packets));
  const protos = $derived(protocolStats(cap.packets));
  const kb = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${(n / 1024).toFixed(1)} KB`);

  async function openFile(e: Event) {
    const f = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!f) return;
    busy = true;
    try {
      const list = decodeAll(await f.arrayBuffer());
      cap.packets = list;
      cap.name = f.name;
      cap.sel = null;
      endRun(startRun(app.projectId, { tool: "capture", target: f.name }), "ok", `${list.length} packets opened`);
      if (!list.length) app.toast("The file has no packets in it.");
      else said(learnTraffic(app.projectId, list, false).length);
    } catch (err) {
      app.toast(err instanceof PcapError ? err.message : `That file couldn't be read: ${err}`, "error");
    } finally {
      busy = false;
      if (input) input.value = "";
    }
  }

  async function addFindings() {
    const seen = new Set<string>();
    for (const p of warnings) {
      const key = `${p.proto}|${p.src}|${p.dst}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const server = p.dport && p.dport < 49152 ? p.dst : p.src;
      await app.addFinding(
        { id: `capture.cleartext.${p.proto.toLowerCase()}`, title: `${p.proto} login sent in clear text`, severity: "high", detail: p.warn ?? "", fix: `Turn off ${p.proto} and use an encrypted alternative (SSH, HTTPS, SFTP, MQTT over TLS).` },
        server,
        "capture",
        `${cap.name}, packet ${p.no}: ${p.src} → ${p.dst}\n${p.info}\n\n${hexDump(p.bytes, 512)}`,
      );
    }
    app.toast(`Added ${seen.size} finding${seen.size === 1 ? "" : "s"} with the packets as evidence`, "success");
  }

  function showFollow() {
    if (!sel) return;
    const r = followStream(cap.packets, sel);
    follow = r.text || "This stream has no readable payload (it may be encrypted).";
  }
</script>

<div class="page">
  <div class="head">
    <div class="titles">
      <h1>Capture</h1>
      <span class="muted">See every packet, decoded, without installing anything else.</span>
    </div>
  </div>

  <div class="card group">
    <div class="row">
      <span class="label">Live capture<span class="muted sub">{engine === "agent" && platform !== "desktop" ? "On your Agent's network interface." : SOURCE[platform]}</span></span>
      {#if live.running}
        <span class="rec" aria-hidden="true"></span><span class="small">{cap.packets.length} packets</span>
        <button class="btn danger" onclick={stopLive}>Stop</button>
      {:else if canLive}
        {#if ifaces.length}
          <select class="field iface" bind:value={iface} aria-label="Interface">
            <option value="">All interfaces</option>
            {#each ifaces as i (i.name)}<option value={i.name}>{i.name}{i.addresses[0] ? ` · ${i.addresses[0]}` : ""}</option>{/each}
          </select>
        {/if}
        <button class="btn primary" onclick={startLive}><Icon name="play" size={16} /> Start</button>
      {:else}
        <button class="btn" onclick={() => app.go("settings", { settings: "agent" })}>Connect an Agent</button>
      {/if}
    </div>
    {#if live.error}
      <div class="row">
        <span class="error small grow" role="alert">{live.error}</span>
        {#if platform === "desktop" && /permission/i.test(live.error)}<button class="btn sm primary" onclick={allow} disabled={allowing}>Allow capture</button>{/if}
      </div>
    {/if}
    {#if live.dropped}<div class="row"><span class="muted small">{live.dropped.toLocaleString()} older packets were dropped to save memory.</span></div>{/if}
    <div class="row">
      <span class="label">Open a capture file<span class="muted sub">.pcap or .pcapng from this app, Wireshark, tcpdump or your router. Decoded on this device; nothing is uploaded.</span></span>
      <button class="btn primary" onclick={() => input?.click()} disabled={busy}>{#if busy}<span class="spinner light"></span>{:else}<Icon name="folder" size={16} />{/if} Open file</button>
      <input bind:this={input} type="file" accept=".pcap,.pcapng,.cap,application/vnd.tcpdump.pcap" hidden onchange={openFile} />
    </div>
  </div>

  {#if !cap.packets.length}
    <div class="card empty">
      <Icon name="packet" size={34} />
      <p><strong>No packets yet</strong><br />Open a .pcap or .pcapng file to inspect it here.</p>
    </div>
  {:else}
    <div class="inline"><strong class="grow">{cap.name}</strong><span class="muted small">{cap.packets.length} packets · {kb(cap.packets.reduce((n, p) => n + p.len, 0))}</span>{#if !live.running}<button class="btn sm" onclick={exportPcap}><Icon name="download" size={14} /> Export .pcap</button>{/if}</div>

    {#if warnings.length}
      <div class="card note warn">
        <Icon name="warning" />
        <div class="grow">
          <strong>{warnings.length} packet{warnings.length > 1 ? "s" : ""} worth a look</strong>
          <div class="muted small">{[...new Set(warnings.map((w) => w.warn))].slice(0, 3).join(" ")}</div>
          <div class="inline" style="margin-top:8px">
            <button class="btn sm" onclick={addFindings}>Add to findings</button>
            <button class="btn sm" onclick={() => (cap.filter = "telnet || http || ftp || mqtt || pop3 || imap")}>Show them</button>
          </div>
        </div>
      </div>
    {/if}

    <div class="searchbox mono" class:bad={filterFn.error}>
      <Icon name="filter" size={16} />
      <input bind:value={cap.filter} placeholder="Display filter, like dns or ip.addr == 192.168.1.20" spellcheck="false" autocapitalize="off" aria-label="Display filter" aria-invalid={!!filterFn.error} />
    </div>
    {#if filterFn.error}<span class="error small" role="alert">{filterFn.error}</span>{/if}
    <div class="chips scroll-x">{#each FILTERS as [f, label] (label)}<button class="chip" class:on={cap.filter === f} onclick={() => (cap.filter = f)}>{label}</button>{/each}</div>

    <div class="segmented" role="tablist">
      {#each [["packets", "Packets"], ["talks", "Conversations"], ["protos", "Protocols"]] as [k, l] (k)}<button role="tab" aria-selected={cap.view === k} class:on={cap.view === k} onclick={() => (cap.view = k as typeof cap.view)}>{l}</button>{/each}
    </div>

    {#if cap.view === "talks"}
      <div class="card flush">
        {#each talks.slice(0, 200) as t (t.a + t.b)}
          <div class="list-row static">
            <span class="txt"><strong class="mono small">{t.a} ↔ {t.b}</strong><span class="sub">{t.protos.join(", ")} · {t.packets} packets · {kb(t.bytes)}</span></span>
            <button class="btn sm" onclick={() => { cap.filter = t.filter; cap.view = "packets"; }}>Show</button>
          </div>
        {/each}
      </div>
    {:else if cap.view === "protos"}
      <div class="card">
        {#each protos as [k, n] (k)}
          <div class="inline stat"><span class="mono small pname">{k}</span><span class="bar grow"><span style="width:{(n / cap.packets.length) * 100}%; background:{PROTO_COLOR[k] ?? 'var(--gray)'}"></span></span><span class="small muted pcount">{n} · {Math.round((n / cap.packets.length) * 100)}%</span></div>
        {/each}
      </div>
    {:else}
      <div class="split" class:has-sel={!!sel}>
        <div class="card flush pkts" role="listbox" aria-label="Packets">
          {#each shown.slice(0, 2000) as p (p.no)}
            <button class="pkt" class:on={cap.sel === p.no} role="option" aria-selected={cap.sel === p.no} onclick={() => (cap.sel = cap.sel === p.no ? null : p.no)}>
              <span class="mono muted no">{p.no}</span>
              <span class="pk-main"><span class="mono small">{p.src} → {p.dst}</span><span class="small pk-info">{#if p.warn}<Icon name="warning" size={12} /> {/if}{p.info}</span></span>
              <span class="proto" style="background:{PROTO_COLOR[p.proto] ?? 'var(--gray)'}">{p.proto}</span>
            </button>
          {:else}<div class="empty">No packets match this filter.</div>{/each}
          {#if shown.length > 2000}<div class="empty small">Showing the first 2,000 of {shown.length}. Narrow it with a filter.</div>{/if}
        </div>
        {#if sel}
          <div class="card pk-detail">
            <div class="inline"><strong class="grow">Packet {sel.no} · {sel.t.toFixed(3)} s</strong>{#if sel.sport !== undefined}<button class="btn sm" onclick={showFollow}>Follow stream</button>{/if}<button class="btn sm plain icon" aria-label="Close" onclick={() => (cap.sel = null)}><Icon name="close" size={15} /></button></div>
            {#if sel.warn}<div class="error small">{sel.warn}</div>{/if}
            {#each sel.layers as l, i (i)}
              <details open={i === sel.layers.length - 1}><summary>{l.title}</summary><ul>{#each l.lines as line, j (j)}<li>{line}</li>{/each}</ul></details>
            {/each}
            <pre class="out">{hexDump(sel.bytes)}</pre>
          </div>
        {:else}
          <div class="card muted small pk-detail hint">Select a packet to see every layer, decoded, and its bytes.</div>
        {/if}
      </div>
    {/if}
  {/if}
  <SchedCard id="traffic" />
</div>

{#if follow !== null}
  <div class="sheet-scrim" role="presentation" onclick={() => (follow = null)}>
    <div class="sheet card wide" role="dialog" aria-modal="true" aria-label="Stream" tabindex="-1" onclick={(e) => e.stopPropagation()} onkeydown={(e) => e.key === "Escape" && (follow = null)}>
      <h2>Stream</h2>
      <pre class="out">{follow}</pre>
      <div class="actions"><button class="btn" onclick={() => (follow = null)}>Close</button></div>
    </div>
  </div>
{/if}

<style>
  .sub { display: block; font-size: 12px; }
  .iface { width: auto; max-width: 220px; }
  .rec { width: 10px; height: 10px; border-radius: 50%; background: var(--red); animation: pulse 1.2s ease-in-out infinite; }
  @keyframes pulse { 50% { opacity: 0.3; } }
  .empty :global(svg) { color: var(--tertiary); }
  .searchbox.bad { box-shadow: inset 0 0 0 1.5px var(--red); }
  .error { color: var(--red); }
  .split { display: grid; gap: 12px; }
  /* Packets and the packet's layers side by side wherever two panes fit. */
  :global(:is([data-panes="2"], [data-panes="3"])) .split { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: start; }
  :global([data-panes="1"]) .hint { display: none; }
  .pkts { max-height: max(200px, calc(var(--vvh, 100vh) * 0.62)); overflow: auto; }
  .pkt { display: flex; align-items: center; gap: 10px; width: 100%; padding: 7px 12px; border: 0; border-bottom: 0.5px solid var(--separator); background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; }
  .pkt.on { background: var(--accent-soft); }
  .no { width: 38px; flex: none; font-size: 12px; }
  .pk-main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .pk-info { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--secondary); }
  .proto { font-size: 10px; font-weight: 700; color: #fff; padding: 2px 6px; border-radius: 5px; flex: none; }
  .pk-detail { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
  .pk-detail details summary { cursor: pointer; font-weight: 600; font-size: 13px; }
  .pk-detail ul { margin: 4px 0 0; padding-left: 18px; font-size: 12px; font-family: var(--mono); white-space: pre-wrap; word-break: break-word; }
  .stat { margin: 4px 0; flex-wrap: nowrap; }
  .pname { width: 70px; }
  .pcount { width: 80px; text-align: right; }
  .bar { height: 8px; border-radius: 4px; background: var(--fill); overflow: hidden; display: block; }
  .bar span { display: block; height: 100%; }
  .wide { width: min(760px, 100%); }
  .spinner.light { border-color: rgb(255 255 255 / 35%); border-top-color: #fff; }
</style>
