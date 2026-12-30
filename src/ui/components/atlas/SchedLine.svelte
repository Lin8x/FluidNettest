<script lang="ts">
  // One line saying when something runs, or nothing when it isn't scheduled.
  import { ruleOf, ruleText, useOf } from "../../../core/jobs";
  import { app } from "../../state.svelte";
  import Icon from "../Icon.svelte";
  let { id, before = "" }: { id: string; before?: string } = $props();
  const text = $derived(ruleText(ruleOf(app.project, id), id));
</script>

{#if useOf(app.project, id) !== "off"}<span class="sline"><Icon name="clock" size={13} />{before ? `${before} ${text[0].toLowerCase()}${text.slice(1)}` : text}</span>{/if}
