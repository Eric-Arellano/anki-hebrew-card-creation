<script lang="ts">
import { CLAUDE_CALL_COST } from '#lib/claude-cost.ts';

let { id }: { id: string } = $props();
</script>

<!-- Left out of the button's name, so it is still found by its words, and given as the button's
     description through `id` instead. -->
<span {id} aria-hidden="true" class="text-xs font-normal opacity-70">{CLAUDE_CALL_COST}</span>
