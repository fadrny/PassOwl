<script lang="ts">
	import type { Strength } from '#lib/utils/password-strength.ts';

	let { strength }: { strength: Strength } = $props();

	const LABELS = ['Velmi slabé', 'Slabé', 'Průměrné', 'Skoro dost silné', 'Silné'];
	const COLORS = ['bg-danger', 'bg-danger', 'bg-moon', 'bg-moon', 'bg-ok-ink'];
</script>

<div class="mt-2" role="status">
	<div class="flex gap-1" aria-hidden="true">
		{#each LABELS.slice(1) as label, index (label)}
			<div
				class="h-1.5 flex-1 rounded-full {index < Math.max(strength.score, 1)
					? COLORS[strength.score]
					: 'bg-line'}"
			></div>
		{/each}
	</div>
	<p class="text-muted mt-1.5 text-sm">
		{LABELS[strength.score]}{strength.hint && !strength.ok ? `. ${strength.hint}` : ''}
	</p>
</div>
