<script lang="ts">
	import NewPasswordFields from '../forms/NewPasswordFields.svelte';
	import SettingsForm from './SettingsForm.svelte';
	import { askConfirm } from '#lib/confirm.svelte.ts';
	import { contacts } from '#lib/contacts.svelte.ts';
	import { session } from '#lib/session.svelte.ts';
	import { createBackup, credentialsToCsv } from '#lib/transfer/backup.ts';
	import { AppError } from '#lib/utils/errors.ts';
	import { formatDate } from '#lib/utils/format.ts';
	import { vault } from '#lib/vault.svelte.ts';

	let password = $state('');
	let formKey = $state(0);
	let fields: NewPasswordFields | undefined = $state();

	function download(name: string, content: string, type: string) {
		const url = URL.createObjectURL(new Blob([content], { type }));
		const link = document.createElement('a');
		link.href = url;
		link.download = `${name}-${new Date().toISOString().slice(0, 10)}.${type === 'text/csv' ? 'csv' : 'json'}`;
		link.click();
		setTimeout(() => URL.revokeObjectURL(url), 10_000);
	}

	async function backup() {
		await fields?.validate();
		const plain = await vault.toPlain();
		download('passowl-zaloha', await createBackup(plain, password), 'application/json');
		password = '';
		formKey++;
		await contacts.rememberBackup();
		return `Záloha obsahuje hesla (${plain.credentials.length}) a poznámky (${plain.notes.length}). Hesla, která s vámi sdílejí jiní, v ní nejsou.`;
	}

	async function exportCsv() {
		if (!vault.credentials.length) throw new AppError('Trezor neobsahuje žádná hesla');
		const agreed = await askConfirm({
			title: 'Stáhnout čitelná hesla?',
			text: 'Soubor CSV není zašifrovaný. Kdokoli ho otevře, uvidí všechna hesla. Po použití ho smažte.',
			action: 'Stáhnout CSV',
			danger: true
		});
		if (!agreed) return;
		download('passowl-hesla', credentialsToCsv(await vault.toPlain()), 'text/csv');
	}
</script>

<SettingsForm
	title="Zašifrovaná záloha"
	description="{contacts.backupAt
		? `Poslední záloha ${formatDate(contacts.backupAt)}. `
		: ''}Hesla, poznámky a kategorie v jednom souboru. Otevře ho jen heslo, které teď zvolíte, i kdyby tento server zmizel."
	submitText="Stáhnout zálohu"
	onSubmit={backup}
>
	{#key formKey}
		<NewPasswordFields
			bind:this={fields}
			bind:password
			username={session.username}
			label="Heslo zálohy"
		/>
	{/key}
</SettingsForm>

<SettingsForm
	title="Export hesel do CSV"
	description="Nešifrovaný soubor pro přechod k jinému správci hesel. Samostatné poznámky a dřívější hesla neobsahuje."
	submitText="Stáhnout CSV"
	onSubmit={exportCsv}
/>
