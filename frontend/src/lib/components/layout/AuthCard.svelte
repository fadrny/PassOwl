<script lang="ts">
	import type { Snippet } from 'svelte';
	import Owl from '../ui/Owl.svelte';

	interface Props {
		title: string;
		asleep?: boolean;
		children: Snippet;
		footer?: Snippet;
	}

	let { title, asleep = false, children, footer }: Props = $props();
</script>

<div class="mx-auto my-auto w-full max-w-md">
	<div class="card px-5 py-8 sm:px-8">
		<div class="mb-6 flex flex-col items-center gap-3 text-center">
			<Owl class="size-16" {asleep} />
			<h1 class="text-2xl font-bold">{title}</h1>
		</div>
		{@render children()}
	</div>
	{#if footer}
		<div class="mt-6 text-center">{@render footer()}</div>
	{/if}
</div>
