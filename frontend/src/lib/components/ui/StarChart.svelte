<script lang="ts">
	import type { Entry } from '#lib/entries.ts';
	import { chartStars } from '#lib/star-chart.ts';
	import { plural } from '#lib/utils/format.ts';

	let { entries, class: className = '' }: { entries: Entry[]; class?: string } = $props();

	const chart = $derived(chartStars(entries));
	const label = $derived(
		`Hvězdná mapa trezoru: ${entries.length} ${plural(entries.length, 'heslo', 'hesla', 'hesel')}. Zlaté hvězdy jsou oblíbená, souhvězdí spojují kategorie.`
	);
	/** Pár hvězd na prázdné obloze by bylo sotva vidět, stovky by se slily. */
	const size = $derived(Math.max(1, 2.2 - chart.stars.length / 25));
	/** Stupnice po obvodu, střídavě plná a prázdná jako u Dürera. */
	const SCALE = (2 * Math.PI * 92.5) / 72;
	const HOURS = Array.from({ length: 12 }, (_, hour) => (hour * Math.PI) / 6);
</script>

<svg viewBox="-100 -100 200 200" class={className} role="img" aria-label={label} fill="none">
	<g stroke="currentColor">
		<circle r="98" stroke-width="0.8" />
		<circle r="90" stroke-width="0.8" />
		<circle r="95" stroke-width="0.5" />
		<circle r="92.5" stroke-width="4.5" stroke-dasharray={SCALE} />
		<g stroke-width="0.4" opacity="0.55">
			{#each HOURS as angle (angle)}
				<path
					d="M{Math.cos(angle) * 8} {Math.sin(angle) * 8}L{Math.cos(angle) * 90} {Math.sin(angle) *
						90}"
				/>
			{/each}
			<circle r="8" />
			<circle r="50" stroke-dasharray="1 2" />
		</g>
		{#each chart.constellations as { stars }, index (index)}
			<polyline points={stars.map(({ x, y }) => `${x},${y}`).join(' ')} stroke-width="0.8" />
		{/each}
	</g>
	{#each chart.stars as { key, x, y, favorite } (key)}
		<g transform="translate({x} {y}) scale({size})">
			{#if favorite}
				<path
					class="fill-gold"
					d="M0-6.5 1.3-1.3 6.5 0 1.3 1.3 0 6.5-1.3 1.3-6.5 0-1.3-1.3z"
					stroke="var(--night)"
					stroke-width="0.8"
				/>
			{:else}
				<path
					fill="currentColor"
					d="M-1-3h2v2h2v2h-2v2h-2v-2h-2v-2h2z"
					stroke="var(--night)"
					stroke-width="0.6"
				/>
			{/if}
		</g>
	{/each}
	<g class="font-display" font-size="9" font-weight="600" fill="currentColor" text-anchor="middle">
		{#each chart.constellations as { name, stars }, index (index)}
			<text
				x={Math.max(-55, Math.min(55, stars[0].x))}
				y={Math.max(-78, stars[0].y - 7 * size)}
				stroke="var(--night)"
				stroke-width="2.5"
				paint-order="stroke"
			>
				{name.length > 18 ? `${name.slice(0, 17)}…` : name}
			</text>
		{/each}
	</g>
</svg>
