<script lang="ts">
	import PasswordInput from '../ui/PasswordInput.svelte';
	import SettingsForm from './SettingsForm.svelte';
	import { openBackup, readBackup } from '#lib/transfer/backup.ts';
	import { type ImportPreview, type PlainVault, parseImport } from '#lib/transfer/import.ts';
	import { AppError } from '#lib/utils/errors.ts';
	import { vault } from '#lib/vault.svelte.ts';

	const MAX_BYTES = 50 * 1024 * 1024;

	let files: FileList | undefined = $state();
	let backup: ReturnType<typeof readBackup> = $state.raw(null);
	let password = $state('');
	let preview = $state.raw<(ImportPreview & { skipped: number }) | null>(null);
	let done = $state(0);

	const total = $derived(preview ? preview.credentials.length + preview.notes.length : 0);

	function reset() {
		backup = null;
		preview = null;
		password = '';
		done = 0;
	}

	async function show(found: ImportPreview) {
		const data = await vault.withoutDuplicates(found);
		const count = (value: PlainVault) => value.credentials.length + value.notes.length;
		preview = { ...found, ...data, skipped: count(found) - count(data) };
	}

	async function next() {
		if (preview) {
			const imported = total;
			await vault.importPlain(preview, (value) => (done = value));
			reset();
			files = undefined;
			return `Importováno záznamů: ${imported}. Původní soubor smažte, pokud není zašifrovaný.`;
		}
		if (backup) {
			const data = await openBackup(backup, password);
			return show({ ...data, source: 'Záloha PassOwl', warnings: [] });
		}
		const file = files?.[0];
		if (!file) throw new AppError('Vyberte soubor');
		if (file.size > MAX_BYTES) throw new AppError('Soubor je příliš velký');
		const text = await file.text();
		backup = readBackup(text);
		if (!backup) await show(parseImport(text));
	}
</script>

<SettingsForm
	title="Import"
	description="Záloha PassOwl, Bitwarden (JSON nebo CSV), nebo CSV z Chromu, Edge a Firefoxu. Soubor se čte jen v tomto prohlížeči."
	submitText={preview ? 'Importovat' : 'Pokračovat'}
	disabled={preview !== null && total === 0}
	onSubmit={next}
>
	<div>
		<label for="import-file" class="block text-sm font-medium text-gray-900">Soubor</label>
		<input
			id="import-file"
			type="file"
			accept=".json,.csv"
			class="mt-2 block w-full text-sm text-gray-700"
			bind:files
			onchange={reset}
		/>
	</div>

	{#if backup && !preview}
		<PasswordInput
			id="backup-password"
			label="Heslo zálohy"
			autocomplete="off"
			required
			bind:value={password}
		/>
	{/if}

	{#if preview}
		<div class="space-y-2 rounded-md border border-gray-200 p-4 text-sm text-gray-700">
			<p class="font-medium text-gray-900">{preview.source}</p>
			<p>
				Přibude hesel: {preview.credentials.length}, poznámek: {preview.notes.length}, kategorií:
				{preview.categories.length}.
			</p>
			{#if preview.skipped > 0}
				<p>Vynechá se {preview.skipped}, protože v trezoru už jsou.</p>
			{/if}
			{#each preview.warnings as warning (warning)}
				<p class="text-yellow-800">{warning}</p>
			{/each}
			{#if preview.credentials.length > 0}
				<ul class="max-h-40 list-inside list-disc overflow-y-auto">
					{#each preview.credentials.slice(0, 100) as item, index (index)}
						<li>{item.title}{item.username && ` (${item.username})`}</li>
					{/each}
					{#if preview.credentials.length > 100}
						<li>a další: {preview.credentials.length - 100}</li>
					{/if}
				</ul>
			{/if}
			{#if done > 0}
				<progress class="w-full" max={total} value={done}></progress>
			{/if}
		</div>
	{/if}
</SettingsForm>
