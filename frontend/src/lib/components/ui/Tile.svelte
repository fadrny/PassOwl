<script lang="ts">
	interface Props {
		title: string;
		class?: string;
	}

	let { title, class: className = 'size-10 text-3xl' }: Props = $props();

	const PATTERNS = [
		'linear-gradient(transparent, transparent)',
		'var(--dither-25)',
		'var(--dither-50)',
		'repeating-linear-gradient(45deg, var(--dots) 0 2px, transparent 2px 6px)',
		'repeating-linear-gradient(var(--dots) 0 2px, transparent 2px 6px)',
		'repeating-linear-gradient(90deg, var(--dots) 0 2px, transparent 2px 6px)',
		'radial-gradient(circle, var(--dots) 2px, transparent 2.5px) 0 0 / 8px 8px'
	];

	const letter = $derived([...title.trim()][0]?.toLocaleUpperCase('cs') ?? '?');
	// Stejný název vypadá vždy stejně
	const hash = $derived(
		[...title].reduce((sum, char) => (sum * 31 + char.codePointAt(0)!) % 65_521, 7)
	);
</script>

<span
	class="tile flex shrink-0 items-center justify-center {className}"
	style="--pattern: {PATTERNS[hash % PATTERNS.length]}"
	aria-hidden="true"
>
	{letter}
</span>
