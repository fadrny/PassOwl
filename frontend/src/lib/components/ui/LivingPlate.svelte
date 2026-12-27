<script lang="ts">
	import Plate from './Plate.svelte';
	import type { Artwork } from '#lib/gallery.ts';
	import { bringToLife } from '#lib/living.ts';
	import { preferences } from '#lib/preferences.svelte.ts';

	let { art }: { art: Artwork } = $props();

	let canvas: HTMLCanvasElement | undefined = $state();
	let alive = $state(false);

	const style = $derived(
		[
			`--ratio: ${art.width / art.height}`,
			`--narrow: ${art.narrow}px`,
			`--wide: ${art.wide}px`,
			`--narrow-x: ${art.narrowAt[0]}%`,
			`--narrow-y: ${art.narrowAt[1]}%`,
			`--wide-x: ${art.wideAt[0]}%`,
			`--wide-y: ${art.wideAt[1]}%`
		].join('; ')
	);

	$effect(() => {
		if (!canvas || !preferences.motion || matchMedia('(prefers-reduced-motion: reduce)').matches) {
			return;
		}
		const stop = bringToLife(canvas, {
			...art,
			source: `/print/${art.name}.mp4`,
			onStart: () => (alive = true)
		});
		return () => {
			stop();
			alive = false;
		};
	});
</script>

<div class="living-frame" aria-hidden="true">
	<div class={['living', { moonlit: art.moon, glare: art.lines, alive }]} {style}>
		<Plate name={art.name} class="still" />
		<Plate name="{art.name}-gold" class="{art.moon ? 'still' : 'lit'} text-gold" />
		<canvas bind:this={canvas}></canvas>
	</div>
</div>
