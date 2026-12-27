<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		title: string;
		description: string;
		children?: Snippet;
	}

	let { title, description, children }: Props = $props();

	const headingId = $props.id();
</script>

<section class="card p-5" aria-labelledby={headingId}>
	<h2 id={headingId} class="text-lg font-bold">{title}</h2>
	<p class="text-muted mt-1 max-w-prose">{description}</p>
	{#if children}
		<div class="mt-4 max-w-lg">{@render children()}</div>
	{/if}
</section>
