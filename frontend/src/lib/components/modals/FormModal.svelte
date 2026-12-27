<script lang="ts">
	import type { Snippet } from 'svelte';
	import { beforeNavigate } from '$app/navigation';
	import Modal from './Modal.svelte';
	import Button from '../ui/Button.svelte';
	import IconButton from '../ui/IconButton.svelte';
	import ErrorMessage from '../ui/ErrorMessage.svelte';
	import { askConfirm } from '#lib/confirm.svelte.ts';
	import { errorMessage } from '#lib/utils/errors.ts';

	interface Props {
		title: string;
		submitText: string;
		/** Obsah formuláře. Podle jeho změny se pozná neuložená práce. */
		value: unknown;
		onClose: () => void;
		/** Po úspěchu se okno zavře, chyba se zobrazí a formulář zůstane vyplněný. */
		onSubmit: () => Promise<void>;
		/** Zeptá se a smaže. Vrací false, když si to uživatel rozmyslel. */
		onDelete?: () => Promise<boolean>;
		deleteLabel?: string;
		size?: 'md' | 'lg';
		children: Snippet;
	}

	let {
		title,
		submitText,
		value,
		onClose,
		onSubmit,
		onDelete,
		deleteLabel = 'Smazat',
		size,
		children
	}: Props = $props();

	const formId = $props.id();
	// Zachytí stav při otevření, proto schválně mimo reaktivitu
	// svelte-ignore state_referenced_locally
	const initial = JSON.stringify(value);

	let busy = $state(false);
	let error = $state('');
	const dirty = $derived(JSON.stringify(value) !== initial);

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (busy) return;
		busy = true;
		error = '';
		try {
			await onSubmit();
			onClose();
		} catch (err) {
			error = errorMessage(err, 'Nepodařilo se uložit změny');
		} finally {
			busy = false;
		}
	}

	async function remove() {
		if (busy || !onDelete) return;
		busy = true;
		error = '';
		try {
			if (await onDelete()) onClose();
		} catch (err) {
			error = errorMessage(err, 'Nepodařilo se smazat záznam');
		} finally {
			busy = false;
		}
	}

	async function close() {
		if (busy) return;
		const discard =
			!dirty ||
			(await askConfirm({
				title: 'Zahodit změny?',
				text: 'Formulář obsahuje změny, které ještě nejsou uložené.',
				action: 'Zahodit změny',
				danger: true
			}));
		if (discard) onClose();
	}

	beforeNavigate((navigation) => {
		if (!dirty) return;
		navigation.cancel();
		// Zavření karty hlídá prohlížeč vlastní otázkou
		if (navigation.type !== 'leave') close();
	});
</script>

<Modal onClose={close} {title} {size} closeOnBackdrop={false}>
	<form id={formId} class="space-y-5" autocomplete="off" onsubmit={submit}>
		{@render children()}
		{#if error}
			<ErrorMessage message={error} />
		{/if}
	</form>
	{#snippet footer()}
		<div class="flex justify-end gap-3">
			{#if onDelete}
				<span class="text-danger-ink mr-auto">
					<IconButton icon="trash" label={deleteLabel} tone="" disabled={busy} onclick={remove} />
				</span>
			{/if}
			<Button variant="secondary" onclick={close} disabled={busy}>Zrušit</Button>
			<Button type="submit" form={formId} loading={busy}>{submitText}</Button>
		</div>
	{/snippet}
</Modal>
