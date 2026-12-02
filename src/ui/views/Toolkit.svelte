<script lang="ts">
  import { app } from "../state.svelte";
  import Ping from "../tools/Ping.svelte";
  import Ports from "../tools/Ports.svelte";
  import Dns from "../tools/Dns.svelte";
  import Tls from "../tools/Tls.svelte";
  import HttpReview from "../tools/HttpReview.svelte";
  import HttpRequest from "../tools/HttpRequest.svelte";
  import Domain from "../tools/Domain.svelte";
  import Rdap from "../tools/Rdap.svelte";
  import Subnet from "../tools/Subnet.svelte";
  import Wol from "../tools/Wol.svelte";

  const TABS: [string, string][] = [
    ["ping", "Ping"], ["ports", "Ports"], ["dns", "DNS"], ["tls", "TLS"], ["web", "Web security"], ["http", "HTTP request"],
    ["domain", "Domain and email"], ["rdap", "Whois / RDAP"], ["subnet", "Subnet"], ["wol", "Wake-on-LAN"],
  ];
</script>

<div class="page">
  <h1>Toolkit</h1>
  <div class="tabs" role="tablist">
    {#each TABS as [id, label]}<button role="tab" aria-selected={app.toolkitTab === id} class:on={app.toolkitTab === id} onclick={() => (app.toolkitTab = id)}>{label}</button>{/each}
  </div>
  {#key app.toolkitTab}
    {#if app.toolkitTab === "ping"}<Ping />
    {:else if app.toolkitTab === "ports"}<Ports />
    {:else if app.toolkitTab === "dns"}<Dns />
    {:else if app.toolkitTab === "tls"}<Tls />
    {:else if app.toolkitTab === "web"}<HttpReview />
    {:else if app.toolkitTab === "http"}<HttpRequest />
    {:else if app.toolkitTab === "domain"}<Domain />
    {:else if app.toolkitTab === "rdap"}<Rdap />
    {:else if app.toolkitTab === "subnet"}<Subnet />
    {:else}<Wol />{/if}
  {/key}
</div>
