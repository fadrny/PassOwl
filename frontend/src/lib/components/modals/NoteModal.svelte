<script lang="ts">
	import { untrack } from 'svelte';
	import FormModal from './FormModal.svelte';
	import Input from '../ui/Input.svelte';
	import { askConfirm } from '#lib/confirm.svelte.ts';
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

	async function remove() {
		const agreed = await askConfirm({
			title: 'Smazat poznámku?',
			text: `„${note?.title}“ se smaže natrvalo.`,
			action: 'Smazat',
			danger: true
		});
		if (agreed && note) await vault.deleteNote(note.id);
		return agreed;
	}
</script>

<FormModal
	title={note ? 'Upravit poznámku' : 'Přidat novou poznámku'}
	submitText={note ? 'Uložit změny' : 'Vytvořit poznámku'}
	size="lg"
	value={form}
	{onClose}
	onSubmit={save}
	onDelete={note && remove}
>
	<Input id="note-title" label="Název *" required maxlength={200} bind:value={form.title} />
	<div>
		<label for="note-content" class="block text-sm font-semibold">Obsah</label>
		<textarea
			id="note-content"
			rows="14"
			maxlength={300_000}
			bind:value={form.content}
			class="field mt-1.5"></textarea>
	</div>
</FormModal>
