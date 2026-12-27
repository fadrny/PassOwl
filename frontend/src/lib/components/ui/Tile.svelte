<script lang="ts">
	interface Props {
		title: string;
		class?: string;
	}

	let { title, class: className = 'size-10 text-lg' }: Props = $props();

	const letter = $derived([...title.trim()][0]?.toLocaleUpperCase('cs') ?? '?');
	// Stejný název má vždy stejnou barvu
	const hue = $derived(
		[...title].reduce((sum, char) => (sum * 31 + char.codePointAt(0)!) % 360, 7)
	);
</script>

<span
	class="tile flex shrink-0 items-center justify-center rounded-lg font-bold {className}"
	style="--hue: {hue}"
	aria-hidden="true"
>
	{letter}
</span>
