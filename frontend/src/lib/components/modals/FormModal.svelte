<script lang="ts">
	import type { Snippet } from 'svelte';
	import Modal from './Modal.svelte';
	import Button from '../ui/Button.svelte';
	import ErrorMessage from '../ui/ErrorMessage.svelte';
	import { errorMessage } from '#lib/utils/errors.ts';

	interface Props {
		title: string;
		submitText: string;
		onClose: () => void;
		/** Po úspěchu se okno zavře, chyba se zobrazí a formulář zůstane vyplněný. */
		onSubmit: () => Promise<void>;
		onDelete?: () => Promise<void>;
		deleteQuestion?: string;
		children: Snippet;
	}

	let { title, submitText, onClose, onSubmit, onDelete, deleteQuestion, children }: Props =
		$props();

	let busy: 'submit' | 'delete' | null = $state(null);
	let error = $state('');

	async function run(kind: 'submit' | 'delete', action: () => Promise<void>) {
		if (busy) return;
		busy = kind;
		error = '';
		try {
			await action();
			onClose();
		} catch (err) {
			error = errorMessage(
				err,
				kind === 'submit' ? 'Nepodařilo se uložit změny' : 'Nepodařilo se smazat záznam'
			);
		} finally {
			busy = null;
		}
	}

	function handleDelete() {
		if (onDelete && confirm(deleteQuestion)) run('delete', onDelete);
	}
</script>

<Modal open {onClose} {title} closeOnBackdrop={false}>
	<form
		class="space-y-4"
		autocomplete="off"
		onsubmit={(event) => {
			event.preventDefault();
			run('submit', onSubmit);
		}}
	>
		{@render children()}

		{#if error}
			<ErrorMessage message={error} />
		{/if}

		<div class="flex justify-between gap-3 border-t border-gray-200 pt-4">
			<div>
				{#if onDelete}
					<Button
						variant="danger"
						onclick={handleDelete}
						disabled={busy !== null}
						loading={busy === 'delete'}
					>
						Smazat
					</Button>
				{/if}
			</div>
			<div class="flex gap-3">
				<Button variant="secondary" onclick={onClose} disabled={busy !== null}>Zrušit</Button>
				<Button type="submit" disabled={busy !== null} loading={busy === 'submit'}>
					{submitText}
				</Button>
			</div>
		</div>
	</form>
</Modal>
