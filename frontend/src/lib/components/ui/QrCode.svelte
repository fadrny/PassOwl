<script lang="ts">
	import { encodeQR } from 'qr';

	let { text, label }: { text: string; label: string } = $props();

	const rows = $derived(encodeQR(text, 'raw', { border: 3 }));
	const path = $derived(
		rows
			.flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : '')))
			.filter(Boolean)
			.join('')
	);
</script>

<!-- Čtečky potřebují tmavý kód na světlém podkladu i v tmavém vzhledu -->
<svg
	viewBox="0 0 {rows.length} {rows.length}"
	class="border-line size-52 rounded-lg border bg-white text-black"
	shape-rendering="crispEdges"
	role="img"
	aria-label={label}
>
	<path d={path} fill="currentColor" />
</svg>
