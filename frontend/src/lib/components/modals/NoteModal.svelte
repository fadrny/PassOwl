<script lang="ts">
	import { untrack } from 'svelte';
	import FormModal from './FormModal.svelte';
	import Input from '../ui/Input.svelte';
	import { AppError } from '#lib/utils/errors.ts';
	import { type Note, vault } from '#lib/vault.svelte.ts';

	let { note, onClose }: { note?: Note; onClose: () => void } = $props();

	let form = $state(
		untrack(() => ({
			title: note?.title ?? '',
			content: note?.broken ? '' : (note?.content ?? '')
		}))
	);

	async function save() {
		if (!form.title.trim()) throw new AppError('Název je povinný');
		if (!note) return vault.addNote(form);
		const current = vault.notes.find((item) => item.id === note.id);
		if (!current) throw new AppError('Poznámka byla mezitím smazána');
		return vault.updateNote(current, form);
	}
</script>

<FormModal
	title={note ? 'Upravit poznámku' : 'Přidat novou poznámku'}
	submitText={note ? 'Uložit změny' : 'Vytvořit poznámku'}
	{onClose}
	onSubmit={save}
	onDelete={note && (() => vault.deleteNote(note.id))}
	deleteQuestion="Opravdu chcete smazat tuto poznámku? Tato akce je nevratná."
>
	<Input id="note-title" label="Název *" required maxlength={200} bind:value={form.title} />
	<div>
		<label for="note-content" class="block text-sm font-medium text-gray-900">Obsah</label>
		<textarea
			id="note-content"
			rows="10"
			maxlength={300_000}
			bind:value={form.content}
			class="mt-2 w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-indigo-500 focus:ring-indigo-500 focus:outline-none"
		></textarea>
	</div>
</FormModal>
