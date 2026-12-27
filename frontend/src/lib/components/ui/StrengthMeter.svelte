<script lang="ts">
	import type { Strength } from '#lib/utils/password-strength.ts';

	let { strength }: { strength: Strength } = $props();

	const LABELS = ['Velmi slabé', 'Slabé', 'Průměrné', 'Skoro dost silné', 'Silné'];
	const COLORS = ['danger', 'danger', 'warn-ink', 'warn-ink', 'ok-ink'];
	/** Čím silnější heslo, tím hustší rastr. */
	const DENSITY = ['var(--dither-25)', 'var(--dither-50)', 'var(--dither-75)', 'var(--dots)'];
</script>

<div class="mt-2" role="status">
	<div class="flex gap-1" aria-hidden="true">
		{#each LABELS.slice(1) as label, index (label)}
			<div
				class="border-ink h-3 flex-1 border"
				style={index < Math.max(strength.score, 1)
					? `--dots: var(--${COLORS[strength.score]}); background: ${DENSITY[index]}`
					: undefined}
			></div>
		{/each}
	</div>
	<p class="text-muted mt-1.5 text-sm">
		{LABELS[strength.score]}{strength.hint && !strength.ok ? `. ${strength.hint}` : ''}
	</p>
</div>
