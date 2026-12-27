<script lang="ts">
	interface Props {
		class?: string;
		/** Spí, dokud je trezor zamčený. */
		asleep?: boolean;
	}

	let { class: className = 'size-8', asleep = false }: Props = $props();
</script>

<svg class="shrink-0 {className}" viewBox="0 0 64 64" aria-hidden="true">
	<path
		d="M10 6c6 0 10 3 13 6h18c3-3 7-6 13-6-1 5-2 9-2 13v17c0 13-9 22-20 22S12 49 12 36V19c0-4-1-8-2-13z"
		fill="#4f46e5"
	/>
	<path d="M20 42c3-3 6-3 8 0 2-3 6-3 8 0 2-3 5-3 8 0 0 8-5 14-12 14s-12-6-12-14z" fill="#a5a0ff" />
	<circle cx="22" cy="26" r="10" fill="#fff" />
	<circle cx="42" cy="26" r="10" fill="#fff" />
	<g class={['eyes', { 'hidden-eyes': asleep }]}>
		<circle cx="22" cy="26" r="6" fill="#f5b83d" />
		<circle cx="42" cy="26" r="6" fill="#f5b83d" />
		<circle cx="22" cy="26" r="3" fill="#1b1a33" />
		<circle cx="42" cy="26" r="3" fill="#1b1a33" />
	</g>
	<g
		class={['eyes', { 'hidden-eyes': !asleep }]}
		fill="none"
		stroke="#1b1a33"
		stroke-width="2.5"
		stroke-linecap="round"
	>
		<path d="M16 26c3 4 9 4 12 0" />
		<path d="M36 26c3 4 9 4 12 0" />
	</g>
	<path d="M32 30l4 5-4 6-4-6z" fill="#f59e0b" />
</svg>

<style>
	.eyes {
		transform-origin: 32px 26px;
		transition:
			opacity 0.2s,
			transform 0.25s;
	}

	.hidden-eyes {
		opacity: 0;
		transform: scaleY(0.1);
	}
</style>
