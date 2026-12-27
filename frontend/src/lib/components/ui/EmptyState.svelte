<script lang="ts" module>
	type Thing =
		| 'amphora'
		| 'astrolabe'
		| 'capsa'
		| 'column'
		| 'hands'
		| 'key'
		| 'lamp'
		| 'masks'
		| 'padlock'
		| 'rack'
		| 'scroll'
		| 'tablet';
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import Plate from './Plate.svelte';
	import { pickThing } from '#lib/gallery.ts';

	interface Props {
		/** Rytiny, ze kterých se pokaždé vybere jiná. */
		art: Thing[];
		title: string;
		text: string;
		heading?: 'h1' | 'h2' | 'h3';
		children?: Snippet;
	}

	let { art, title, text, heading = 'h2', children }: Props = $props();

	// Aplikace za přihlášením se na serveru nevykresluje, výběr tedy může proběhnout hned
	// svelte-ignore state_referenced_locally
	const name = pickThing(art);
</script>

<div class="flex flex-col items-center px-6 py-10 text-center">
	<div class="relative size-50">
		<Plate {name} class="dark-hidden" />
		<Plate name="{name}-night" class="light-hidden" />
		{#if name === 'lamp'}
			<Plate name="lamp-rays" class="rays text-gold" />
			<Plate name="lamp-flame" class="flame text-gold" />
		{/if}
	</div>
	<svelte:element this={heading} class="mt-4 text-lg font-semibold">{title}</svelte:element>
	<p class="text-muted mt-1 max-w-sm">{text}</p>
	{#if children}
		<div class="mt-5 flex flex-wrap justify-center gap-3">{@render children()}</div>
	{/if}
</div>
