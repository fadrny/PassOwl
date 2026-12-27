<script lang="ts">
	import { untrack } from 'svelte';
	import FormModal from './FormModal.svelte';
	import Callout from '../ui/Callout.svelte';
	import CategorySelect from '../ui/CategorySelect.svelte';
	import Input from '../ui/Input.svelte';
	import PasswordGenerator from '../ui/PasswordGenerator.svelte';
	import PasswordInput from '../ui/PasswordInput.svelte';
	import { AppError } from '#lib/utils/errors.ts';
	import { type Credential, vault } from '#lib/vault.svelte.ts';

	interface Props {
		/** Bez hesla k úpravě se vytváří nové. */
		credential?: Credential;
		onClose: () => void;
	}

	let { credential, onClose }: Props = $props();

	let form = $state(
		untrack(() => ({
			title: credential?.title ?? '',
			username: credential?.username ?? '',
			password: '',
			url: credential?.url ?? '',
			categoryIds: credential?.categoryIds ?? []
		}))
	);
	let passwordShown = $state(false);

	const recipients = $derived(
		credential ? vault.sharesOf(credential.id).map((share) => share.recipient.username) : []
	);

	async function save() {
		if (!form.title.trim()) throw new AppError('Název je povinný');
		if (!credential) {
			if (!form.password) throw new AppError('Heslo je povinné');
			return vault.addCredential(form);
		}
		// Po souběžné změně má trezor novější verzi než ta, se kterou se okno otevřelo
		const current = vault.credentials.find((item) => item.id === credential.id);
		if (!current) throw new AppError('Heslo bylo mezitím smazáno');
		return vault.updateCredential(current, form);
	}
</script>

<FormModal
	title={credential ? 'Upravit heslo' : 'Přidat nové heslo'}
	submitText={credential ? 'Uložit změny' : 'Přidat heslo'}
	value={form}
	{onClose}
	onSubmit={save}
>
	<Input
		id="credential-title"
		label="Název *"
		placeholder="např. Gmail, GitHub..."
		required
		maxlength={200}
		bind:value={form.title}
	/>
	<Input
		id="credential-username"
		label="Uživatelské jméno"
		placeholder="email nebo login"
		maxlength={200}
		bind:value={form.username}
	/>
	<div>
		<PasswordInput
			id="credential-password"
			label={credential ? 'Nové heslo' : 'Heslo *'}
			placeholder={credential ? 'Prázdné pole ponechá současné heslo' : ''}
			required={!credential}
			maxlength={1000}
			autocomplete="new-password"
			bind:shown={passwordShown}
			bind:value={form.password}
		/>
		<PasswordGenerator
			onGenerate={(password) => {
				form.password = password;
				passwordShown = true;
			}}
		/>
	</div>
	<Input
		inputmode="url"
		id="credential-url"
		label="Web"
		placeholder="https://..."
		maxlength={2000}
		bind:value={form.url}
	/>
	<CategorySelect bind:selectedIds={form.categoryIds} />

	{#if recipients.length > 0}
		<Callout>
			<p>Heslo sdílíte s: {recipients.join(', ')}. Uložením se změna projeví i u nich.</p>
		</Callout>
	{/if}
</FormModal>
