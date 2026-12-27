<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		label: string;
		children: Snippet;
		actions?: Snippet;
	}

	let { label, children, actions }: Props = $props();
</script>

<div
	class="grid min-h-16 grid-cols-[minmax(0,1fr)_auto] content-center items-center gap-x-2 py-2 pr-1 pl-4"
>
	<dt class="text-muted text-sm">{label}</dt>
	<dd class="col-start-1 wrap-break-word">{@render children()}</dd>
	{#if actions}
		<dd class="col-start-2 row-span-2 row-start-1 flex">{@render actions()}</dd>
	{/if}
</div>
