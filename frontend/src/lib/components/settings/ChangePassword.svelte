<script lang="ts">
	import NewPasswordFields from '../forms/NewPasswordFields.svelte';
	import PasswordInput from '../ui/PasswordInput.svelte';
	import SettingsForm from './SettingsForm.svelte';
	import { session } from '#lib/session.svelte.ts';

	let current = $state('');
	let password = $state('');
	let formKey = $state(0);
	let fields: NewPasswordFields | undefined = $state();

	async function change() {
		await fields?.validate();
		await session.changePassword(current, password);
		current = password = '';
		formKey++;
		const review = session.user?.passkey_count ? ' Přístupové klíče platí dál, cizí odeberte.' : '';
		return `Hlavní heslo je změněné. Ostatní zařízení se musí přihlásit znovu.${review}`;
	}
</script>

<SettingsForm
	title="Změna hlavního hesla"
	description="Uložená data zůstanou beze změny. Starší zálohy se otevírají heslem, které mají vlastní."
	submitText="Změnit heslo"
	onSubmit={change}
>
	<PasswordInput
		id="current-password"
		label="Současné heslo"
		autocomplete="current-password"
		required
		bind:value={current}
	/>
	{#key formKey}
		<NewPasswordFields
			bind:this={fields}
			bind:password
			username={session.username}
			label="Nové heslo"
		/>
	{/key}
</SettingsForm>
