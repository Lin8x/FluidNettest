<script lang="ts">
  import { where, whereLabel } from "../../core/api";
  import Icon from "../components/Icon.svelte";
  let { tool }: { tool: string } = $props();
  const w = $derived(where(tool));
</script>

<span class="where" title="Where this tool runs">
  <Icon name={w === "agent" ? "server" : w === "none" ? "warning" : "bolt"} size={14} /> Runs on: {whereLabel(w)}
</span>
