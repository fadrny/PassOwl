<script lang="ts">
	let { value }: { value: string } = $props();

	const kind = (char: string) =>
		/\d/.test(char) ? 'text-digit' : /[\p{L}\s]/u.test(char) ? '' : 'text-symbol';

	/** Číslice a symboly mají vlastní barvu, aby se 0 a O nebo 1 a l nepletly při opisování. */
	const parts = $derived(
		[...value].reduce<{ text: string; kind: string }[]>((result, char) => {
			const last = result.at(-1);
			if (last?.kind === kind(char)) last.text += char;
			else result.push({ text: char, kind: kind(char) });
			return result;
		}, [])
	);
</script>

<span class="font-mono break-all whitespace-pre-wrap">
	{#each parts as part, index (index)}<span class={part.kind}>{part.text}</span>{/each}
</span>
