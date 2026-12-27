<script lang="ts">
	import { untrack } from 'svelte';
	import FormModal from './FormModal.svelte';
	import Button from '../ui/Button.svelte';
	import CategorySelect from '../ui/CategorySelect.svelte';
	import Input from '../ui/Input.svelte';
	import PasswordInput from '../ui/PasswordInput.svelte';
	import { AppError } from '#lib/utils/errors.ts';
	import { generatePassword } from '#lib/utils/generate-password.ts';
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
	let generator = $state({ length: 20, digits: true, symbols: true });
	let showGenerator = $state(false);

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
	{onClose}
	onSubmit={save}
	onDelete={credential && (() => vault.deleteCredential(credential.id))}
	deleteQuestion="Opravdu chcete smazat toto heslo? Akce je nevratná a zruší i všechna jeho sdílení."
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
			bind:value={form.password}
		/>
		<div class="mt-2 flex flex-wrap items-center gap-3 text-sm text-gray-700">
			<Button
				variant="secondary"
				size="sm"
				onclick={() => {
					form.password = generatePassword(generator);
					showGenerator = true;
				}}
			>
				Vygenerovat
			</Button>
			{#if showGenerator}
				<label class="flex items-center gap-2">
					Délka {generator.length}
					<input type="range" min="12" max="64" bind:value={generator.length} />
				</label>
				<label><input type="checkbox" bind:checked={generator.digits} /> číslice</label>
				<label><input type="checkbox" bind:checked={generator.symbols} /> symboly</label>
			{/if}
		</div>
	</div>
	<Input
		inputmode="url"
		id="credential-url"
		label="URL"
		placeholder="https://..."
		maxlength={2000}
		bind:value={form.url}
	/>
	<CategorySelect bind:selectedIds={form.categoryIds} />

	{#if recipients.length > 0}
		<p class="rounded-md border border-blue-200 bg-blue-50 p-3 text-sm text-blue-700">
			Heslo sdílíte s: {recipients.join(', ')}. Uložením se změna projeví i u nich.
		</p>
	{/if}
</FormModal>
