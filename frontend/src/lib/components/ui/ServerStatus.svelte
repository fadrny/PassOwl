<script lang="ts">
	import { onMount } from 'svelte';
	import Button from './Button.svelte';
	import Callout from './Callout.svelte';
	import Owl from './Owl.svelte';
	import { backend } from '#lib/backend.svelte.ts';

	let seconds = $state(0);

	onMount(() => {
		const timer = setInterval(() => seconds++, 1000);
		return () => clearInterval(timer);
	});

	function retry() {
		seconds = 0;
		backend.status = 'waking';
		backend.ready().catch(() => {});
	}
</script>

<div class="raised">
	{#if backend.status === 'waking'}
		<div class="flex items-center gap-4 p-4">
			<Owl class="size-10" asleep />
			<div class="min-w-0 flex-1 text-sm">
				<p class="font-semibold">Server se probouzí</p>
				<p class="text-muted">
					Když ho delší dobu nikdo nepotřebuje, usne. Do minuty bývá vzhůru, zatím můžete psát dál.
				</p>
			</div>
			<span
				class="font-display text-2xl leading-none font-bold whitespace-nowrap tabular-nums"
				aria-hidden="true"
			>
				{seconds} s
			</span>
		</div>
	{:else}
		<Callout kind="warning" role="alert">
			<p>Server neodpovídá. Zkontrolujte připojení k internetu.</p>
			<Button size="sm" onclick={retry}>Zkusit znovu</Button>
		</Callout>
	{/if}
</div>
