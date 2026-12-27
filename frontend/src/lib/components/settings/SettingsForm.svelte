<script lang="ts">
	import type { Snippet } from 'svelte';
	import SettingsCard from './SettingsCard.svelte';
	import Button from '../ui/Button.svelte';
	import Callout from '../ui/Callout.svelte';
	import ErrorMessage from '../ui/ErrorMessage.svelte';
	import { errorMessage } from '#lib/utils/errors.ts';

	interface Props {
		title: string;
		description: string;
		submitText: string;
		danger?: boolean;
		disabled?: boolean;
		/** Vrácený text se zobrazí jako potvrzení. */
		onSubmit: () => Promise<string | void>;
		children?: Snippet;
	}

	let {
		title,
		description,
		submitText,
		danger = false,
		disabled = false,
		onSubmit,
		children
	}: Props = $props();

	let busy = $state(false);
	let error = $state('');
	let success = $state('');

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (busy) return;
		busy = true;
		error = success = '';
		try {
			success = (await onSubmit()) ?? '';
		} catch (err) {
			error = errorMessage(err, 'Akce se nezdařila');
		} finally {
			busy = false;
		}
	}
</script>

<SettingsCard {title} {description}>
	<form class="space-y-5" onsubmit={submit}>
		{@render children?.()}
		{#if error}
			<ErrorMessage message={error} />
		{/if}
		{#if success}
			<Callout kind="ok" role="status"><p class="font-medium">{success}</p></Callout>
		{/if}
		<Button type="submit" variant={danger ? 'danger' : 'primary'} loading={busy} {disabled}>
			{submitText}
		</Button>
	</form>
</SettingsCard>
