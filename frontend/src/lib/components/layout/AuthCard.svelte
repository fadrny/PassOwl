<script lang="ts">
	import { type Snippet, onMount } from 'svelte';
	import { page } from '$app/state';
	import LivingPlate from '../ui/LivingPlate.svelte';
	import MotionToggle from '../ui/MotionToggle.svelte';
	import Owl from '../ui/Owl.svelte';
	import { GUARDIANS, HOSTS, hang, prepare, visit } from '#lib/gallery.ts';

	interface Props {
		title: string;
		/** Trezor hlídají strážci, nové uživatele vítají hostitelky. Pokaždé někdo jiný. */
		guard?: 'guardian' | 'host';
		asleep?: boolean;
		children: Snippet;
		footer?: Snippet;
	}

	let { title, guard = 'guardian', asleep = false, children, footer }: Props = $props();

	// Kdo u dveří stojí, ten u nich zůstane, dokud stránka neodejde
	// svelte-ignore state_referenced_locally
	const name = visit.arriving && page.data.picture ? page.data.picture : hang(guard);
	const art = [...GUARDIANS, ...HOSTS].find((artwork) => artwork.name === name) ?? GUARDIANS[0];

	// Další stráž se připraví, dokud je klid
	onMount(() => {
		const timer = setTimeout(() => {
			prepare('guardian');
			prepare('host');
		}, 2000);
		return () => clearTimeout(timer);
	});
</script>

<div
	class="auth grid flex-1 max-lg:grid-rows-[auto_1fr] lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
>
	<div class="bg-night text-on-night border-ink max-lg:border-b-2 lg:border-r-2">
		<div class="relative h-40 overflow-hidden sm:h-56 lg:sticky lg:top-0 lg:h-dvh">
			<LivingPlate {art} />
			<div class="bg-night absolute bottom-0 left-0 flex items-center">
				<MotionToggle class="still:pl-3" />
				<p class="still:pl-3 py-1.5 pr-3 text-xs max-lg:hidden" aria-hidden="true">
					{art.caption}
				</p>
			</div>
		</div>
	</div>

	<div class="flex flex-col px-5 py-8 sm:py-12">
		<div class="mx-auto w-full max-w-md lg:my-auto">
			<Owl class="size-12" {asleep} />
			<h1 class="font-display mt-3 mb-6 text-4xl leading-none font-bold sm:text-5xl">{title}</h1>
			{@render children()}
			{#if footer}
				<div class="border-ink mt-8 border-t-2 pt-4">{@render footer()}</div>
			{/if}
		</div>
	</div>
</div>
