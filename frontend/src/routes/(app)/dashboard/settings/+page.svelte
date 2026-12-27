<script lang="ts">
	import PageHeader from '#lib/components/layout/PageHeader.svelte';
	import ChangePassword from '#lib/components/settings/ChangePassword.svelte';
	import ExportVault from '#lib/components/settings/ExportVault.svelte';
	import ImportVault from '#lib/components/settings/ImportVault.svelte';
	import SettingsForm from '#lib/components/settings/SettingsForm.svelte';
	import PasswordInput from '#lib/components/ui/PasswordInput.svelte';
	import { session } from '#lib/session.svelte.ts';

	let password = $state('');

	async function deleteAccount() {
		const question = `Smazat účet ${session.username} a všechna jeho data? Tuto akci nelze vrátit.`;
		if (confirm(question)) await session.deleteAccount(password);
	}
</script>

<svelte:head>
	<title>Nastavení - PassOwl</title>
</svelte:head>

<div class="space-y-6">
	<PageHeader title="Nastavení" description="Hlavní heslo, zálohy a účet." />
	<ChangePassword />
	<ExportVault />
	<ImportVault />
	<SettingsForm
		title="Odhlásit všechna zařízení"
		description="Použijte, když jste se zapomněli odhlásit jinde. Odhlásí i toto zařízení."
		submitText="Odhlásit všude"
		onSubmit={() => session.logoutEverywhere()}
	/>
	<SettingsForm
		title="Smazání účtu"
		description="Smaže účet, hesla, poznámky, kategorie i sdílení. Příjemci přijdou o hesla, která s nimi sdílíte. Nejdřív si stáhněte zálohu."
		submitText="Smazat účet"
		danger
		onSubmit={deleteAccount}
	>
		<PasswordInput
			id="delete-password"
			label="Hlavní heslo"
			autocomplete="current-password"
			required
			bind:value={password}
		/>
	</SettingsForm>
</div>
