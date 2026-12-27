<script lang="ts">
	import { type Snippet, onMount } from 'svelte';
	import LivingPlate from '../ui/LivingPlate.svelte';
	import MotionToggle from '../ui/MotionToggle.svelte';
	import Owl from '../ui/Owl.svelte';
	import { type Artwork, GUARDIANS, HOSTS, hang, preload } from '#lib/gallery.ts';

	interface Props {
		title: string;
		/** Trezor hlídají strážci, nové uživatele vítají hostitelky. Pokaždé někdo jiný. */
		guard?: 'guardian' | 'host';
		asleep?: boolean;
		children: Snippet;
		footer?: Snippet;
	}

	let { title, guard = 'guardian', asleep = false, children, footer }: Props = $props();

	let art = $state.raw<Artwork | null>(null);

	onMount(async () => {
		// Vybírá až prohlížeč, protože server neví, kdo tu visel minule. Do té doby je tu noc.
		const next = hang(guard, guard === 'host' ? HOSTS : GUARDIANS);
		await preload(next.name, `${next.name}-gold`);
		art = next;
	});
</script>

<div
	class="auth grid flex-1 max-lg:grid-rows-[auto_1fr] lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
>
	<div class="bg-night text-on-night border-ink max-lg:border-b-2 lg:border-r-2">
		<div class="relative h-40 overflow-hidden sm:h-56 lg:sticky lg:top-0 lg:h-dvh">
			{#if art}
				<div class="printing absolute inset-0">
					<LivingPlate {art} />
				</div>
				<div class="bg-night absolute bottom-0 left-0 flex items-center">
					<MotionToggle />
					<p class="py-1.5 pr-3 text-xs motion-reduce:pl-3 max-lg:hidden" aria-hidden="true">
						{art.caption}
					</p>
				</div>
			{/if}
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
