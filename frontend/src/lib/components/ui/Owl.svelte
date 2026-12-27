<script lang="ts">
	interface Props {
		class?: string;
		/** Spí, dokud je trezor zamčený. */
		asleep?: boolean;
	}

	let { class: className = 'size-8', asleep = false }: Props = $props();

	const EYES = [2, 10];
</script>

<!-- Sova z athénské mince, překreslená do mřížky 16 × 16 -->
<svg
	class="shrink-0 {className}"
	viewBox="0 0 16 16"
	shape-rendering="crispEdges"
	aria-hidden="true"
>
	<path
		fill="currentColor"
		fill-rule="evenodd"
		d="M0 0h1v1h1v1h2v1h8V2h2V1h1V0h1v12h-1v2h-1v1h-2v1H4v-1H2v-1H1v-2H0zM2 4v1H1v4h1v1h4V9h1V5H6V4zM10 4v1H9v4h1v1h4V9h1V5h-1V4zM4 13v1h1v-1zM7 13v1h2v-1zM11 13v1h1v-1z"
	/>
	{#each EYES as x (x)}
		{#if asleep}
			<path fill="currentColor" d="M{x - 1} 7h6v1h-6z" />
		{:else}
			<path fill="var(--gold)" d="M{x} 5h4v4h-4z" />
			<path fill="var(--on-gold)" d="M{x + 1} 6h2v2h-2z" />
		{/if}
	{/each}
	<path fill="var(--gold)" d="M7 9h2v2H7z" />
</svg>
