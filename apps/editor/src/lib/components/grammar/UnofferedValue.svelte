<script lang="ts">
let {
  id,
  value,
  list,
}: {
  id: string;
  value: string;
  // The name of the dropdown that holds the choices, which shows none of them until opened. Chips
  // show theirs beside the message, so they need none.
  list?: string;
} = $props();

const instead = $derived(
  list === undefined
    ? "which isn't one of these. Choose one."
    : `which isn't in the ${list} list. Choose a ${list.toLowerCase()} from the list.`,
);
</script>

<!-- `<bdi>`, since the value is whatever the note holds, which may be Hebrew, inside an English
     sentence. -->
<p {id} class="basis-full text-sm text-red-400">Anki has “<bdi>{value}</bdi>” here, {instead}</p>
