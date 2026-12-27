<script lang="ts">
	import type { Strength } from '#lib/utils/password-strength.ts';

	let { strength }: { strength: Strength } = $props();

	const LABELS = ['Velmi slabé', 'Slabé', 'Průměrné', 'Skoro dost silné', 'Silné'];
	const COLORS = ['bg-red-500', 'bg-red-500', 'bg-yellow-500', 'bg-yellow-500', 'bg-green-600'];
</script>

<div class="mt-2" role="status">
	<div class="flex gap-1" aria-hidden="true">
		{#each LABELS.slice(1) as label, index (label)}
			<div
				class="h-1.5 flex-1 rounded {index < Math.max(strength.score, 1)
					? COLORS[strength.score]
					: 'bg-gray-200'}"
			></div>
		{/each}
	</div>
	<p class="mt-1 text-sm text-gray-600">
		{LABELS[strength.score]}{strength.hint && !strength.ok ? `. ${strength.hint}` : ''}
	</p>
</div>
