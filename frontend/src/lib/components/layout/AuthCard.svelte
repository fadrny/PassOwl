<script lang="ts">
	import type { Snippet } from 'svelte';
	import Owl from '../ui/Owl.svelte';
	import Plate from '../ui/Plate.svelte';

	interface Props {
		title: string;
		/** Zamčený trezor hlídá Medúza ze štítu Athény, nové uživatele vítá Athéna. */
		guard?: keyof typeof GUARDS;
		asleep?: boolean;
		children: Snippet;
		footer?: Snippet;
	}

	const GUARDS = {
		medusa: {
			plates: [['medusa', '']],
			caption: 'Antonio Canova, Hlava Medúzy, 1806–1807',
			wide: { fit: 'max(880px, 100%)', at: 'center bottom' },
			narrow: { fit: '520px', at: '50% 57%' }
		},
		athena: {
			plates: [
				['athena', 'glare'],
				['athena-gold', 'text-gold']
			],
			caption: 'Jan Saenredam podle Hendricka Goltzia, Pallas Athéna, kolem 1595',
			wide: { fit: 'auto max(906px, 100%)', at: '72% top' },
			narrow: { fit: '620px', at: '88% 46%' }
		}
	};

	let { title, guard = 'medusa', asleep = false, children, footer }: Props = $props();

	const art = $derived(GUARDS[guard]);
</script>

<div class="grid flex-1 max-lg:grid-rows-[auto_1fr] lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
	<div class="bg-night text-on-night border-ink max-lg:border-b-2 lg:border-r-2" aria-hidden="true">
		<div class="relative h-40 overflow-hidden sm:h-56 lg:sticky lg:top-0 lg:h-dvh">
			{#each art.plates as [name, color] (name)}
				<Plate {name} {...art.narrow} class="{color} lg:hidden" />
				<Plate {name} {...art.wide} class="{color} max-lg:hidden" />
			{/each}
			<p class="bg-night absolute bottom-0 left-0 px-3 py-1.5 text-xs max-lg:hidden">
				{art.caption}
			</p>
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
