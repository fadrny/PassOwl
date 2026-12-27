<script lang="ts">
	import Icon from './Icon.svelte';

	let { value = $bindable(), label }: { value: string; label: string } = $props();
</script>

<!-- Na id spoléhá klávesová zkratka v layoutu aplikace -->
<div class="relative flex-1">
	<Icon name="search" class="text-muted pointer-events-none absolute top-3 left-3 size-5" />
	<input
		id="vault-search"
		type="search"
		class="field pl-10"
		placeholder="Hledat"
		aria-label={label}
		autocomplete="off"
		spellcheck="false"
		bind:value
	/>
</div>
