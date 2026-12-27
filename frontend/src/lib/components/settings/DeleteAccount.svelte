<script lang="ts">
	import SettingsForm from './SettingsForm.svelte';
	import PasswordInput from '../ui/PasswordInput.svelte';
	import { askConfirm } from '#lib/confirm.svelte.ts';
	import { session } from '#lib/session.svelte.ts';

	let password = $state('');

	async function deleteAccount() {
		const agreed = await askConfirm({
			title: `Smazat účet ${session.username}?`,
			text: 'Smažou se i všechna hesla, poznámky a kategorie. Tuto akci nelze vrátit.',
			action: 'Smazat účet natrvalo',
			danger: true
		});
		if (agreed) await session.deleteAccount(password);
	}
</script>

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
