<script lang="ts">
	import type { Snippet } from 'svelte';
	import DetailField from './DetailField.svelte';
	import CopyButton from '../ui/CopyButton.svelte';
	import IconButton from '../ui/IconButton.svelte';
	import SecretText from '../ui/SecretText.svelte';

	interface Props {
		label: string;
		/** Co tlačítka zobrazí a zkopírují, ve čtvrtém pádě. */
		what: string;
		value: string;
		extra?: Snippet;
	}

	let { label, what, value, extra }: Props = $props();

	let shown = $state(false);
</script>

<DetailField {label}>
	{#if shown}
		<SecretText {value} />
	{:else}
		<span class="tracking-widest" aria-hidden="true">••••••••••</span>
		<span class="sr-only">skryté</span>
	{/if}
	{#snippet actions()}
		<IconButton
			icon={shown ? 'eyeOff' : 'eye'}
			label="{shown ? 'Skrýt' : 'Zobrazit'} {what}"
			onclick={() => (shown = !shown)}
		/>
		<CopyButton label="Kopírovat {what}" {value} secret />
		{@render extra?.()}
	{/snippet}
</DetailField>
