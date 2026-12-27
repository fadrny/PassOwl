<script lang="ts">
	import type { Snippet } from 'svelte';
	import Button from '../ui/Button.svelte';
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
	const headingId = $props.id();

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

<section class="rounded-lg bg-white p-6 shadow" aria-labelledby={headingId}>
	<h2 id={headingId} class="text-lg font-medium text-gray-900">{title}</h2>
	<p class="mt-1 text-sm text-gray-600">{description}</p>
	<form class="mt-4 max-w-md space-y-4" onsubmit={submit}>
		{@render children?.()}
		{#if error}
			<ErrorMessage message={error} />
		{/if}
		{#if success}
			<p class="rounded-md bg-green-50 p-4 text-sm font-medium text-green-800" role="status">
				{success}
			</p>
		{/if}
		<Button type="submit" variant={danger ? 'danger' : 'primary'} loading={busy} {disabled}>
			{submitText}
		</Button>
	</form>
</section>
