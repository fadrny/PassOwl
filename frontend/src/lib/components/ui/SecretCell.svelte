<script lang="ts">
	import Button from './Button.svelte';
	import CopyButton from './CopyButton.svelte';
	import { errorMessage } from '#lib/utils/errors.ts';

	interface Props {
		reveal: () => Promise<string>;
	}

	let { reveal }: Props = $props();

	let password = $state('');
	let shown = $state(false);

	async function toggle() {
		if (shown) {
			shown = false;
			password = '';
			return;
		}
		try {
			password = await reveal();
			shown = true;
		} catch (error) {
			alert(errorMessage(error, 'Heslo se nepodařilo dešifrovat'));
		}
	}
</script>

<div class="flex items-center gap-2">
	{#if shown}
		<span class="rounded bg-gray-100 px-2 py-1 font-mono text-sm">{password}</span>
	{:else}
		<span class="font-mono text-gray-400" aria-hidden="true">•••••••••</span>
	{/if}
	<CopyButton label="Kopírovat heslo" value={reveal} secret />
	<Button variant="secondary" size="sm" onclick={toggle}>{shown ? 'Skrýt' : 'Zobrazit'}</Button>
</div>
