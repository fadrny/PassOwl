<script lang="ts">
	import { printUrl } from '#lib/prints.ts';

	interface Props {
		/** Soubor v src/print bez přípony. */
		name: string;
		/** Velikost a umístění jako u mask-size a mask-position. */
		fit?: string;
		at?: string;
		class?: string;
	}

	let { name, fit = '100% 100%', at = 'center', class: className = '' }: Props = $props();
</script>

<span
	class="plate {className}"
	style="--plate: url({printUrl(`${name}.png`)}); --fit: {fit}; --at: {at}"
	aria-hidden="true"
></span>
