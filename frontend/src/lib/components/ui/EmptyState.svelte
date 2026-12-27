<script lang="ts">
	import type { Snippet } from 'svelte';
	import Owl from './Owl.svelte';

	interface Props {
		title: string;
		text: string;
		children?: Snippet;
	}

	let { title, text, children }: Props = $props();
</script>

<div class="flex flex-col items-center px-6 py-12 text-center">
	<Owl class="size-14 opacity-80" />
	<h2 class="mt-4 text-lg font-semibold">{title}</h2>
	<p class="text-muted mt-1 max-w-sm">{text}</p>
	{#if children}
		<div class="mt-5 flex flex-wrap justify-center gap-3">{@render children()}</div>
	{/if}
</div>
