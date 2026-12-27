<script lang="ts">
	interface Props {
		/** Soubor ve static/print bez přípony. */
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
	style="--plate: url(/print/{name}.png); --fit: {fit}; --at: {at}"
	aria-hidden="true"
></span>
