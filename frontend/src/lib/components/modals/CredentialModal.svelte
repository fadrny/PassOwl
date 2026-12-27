<script lang="ts">
	import { untrack } from 'svelte';
	import FormModal from './FormModal.svelte';
	import Button from '../ui/Button.svelte';
	import Callout from '../ui/Callout.svelte';
	import CategorySelect from '../ui/CategorySelect.svelte';
	import IconButton from '../ui/IconButton.svelte';
	import Input from '../ui/Input.svelte';
	import PasswordGenerator from '../ui/PasswordGenerator.svelte';
	import PasswordInput from '../ui/PasswordInput.svelte';
	import TotpInput from '../ui/TotpInput.svelte';
	import { type CredentialSecret, MAX_FIELDS, MAX_URLS } from '#lib/record.ts';
	import { AppError } from '#lib/utils/errors.ts';
	import { type Credential, vault } from '#lib/vault.svelte.ts';

	interface Props {
		/** Bez záznamu k úpravě se vytváří nový. */
		edited?: { credential: Credential; secret: CredentialSecret };
		onClose: () => void;
	}

	let { edited, onClose }: Props = $props();

	const initial = untrack(() => ({
		title: edited?.credential.title ?? '',
		username: edited?.credential.username ?? '',
		password: edited?.secret.password ?? '',
		urls: edited?.credential.urls.length ? edited.credential.urls : [''],
		categoryIds: edited?.credential.categoryIds ?? [],
		notes: edited?.secret.notes ?? '',
		totp: edited?.secret.totp ?? '',
		fields: edited?.secret.fields ?? []
	}));
	let form = $state(structuredClone(initial));
	let passwordShown = $state(false);
	let totpOpen = $state(initial.totp !== '');

	const recipients = $derived(
		edited ? vault.sharesOf(edited.credential.id).map((share) => share.recipient.username) : []
	);

	async function save() {
		if (!form.title.trim()) throw new AppError('Název je povinný');
		if (!form.password) throw new AppError('Heslo je povinné');
		if (!edited) return vault.addCredential({ ...form, shareExtras: false });

		// Po souběžné změně má trezor novější verzi než ta, se kterou se okno otevřelo.
		// Ukládá se jen to, co uživatel změnil, aby nepřepsal úpravy odjinud.
		const { id } = edited.credential;
		const current = vault.credentials.find((item) => item.id === id);
		if (!current) throw new AppError('Heslo bylo mezitím smazáno');
		const changes = Object.entries($state.snapshot(form)).filter(
			([name, value]) =>
				JSON.stringify(value) !== JSON.stringify(initial[name as keyof typeof initial])
		);
		return vault.updateCredential(current, Object.fromEntries(changes));
	}
</script>

<FormModal
	title={edited ? 'Upravit heslo' : 'Přidat nové heslo'}
	submitText={edited ? 'Uložit změny' : 'Přidat heslo'}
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
			label="Heslo *"
			hint={edited ? 'Když ho změníte, staré zůstane v dřívějších heslech.' : undefined}
			required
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

	<div class="space-y-3">
		{#each form.urls, index (index)}
			<div class="flex items-end gap-1">
				<div class="min-w-0 flex-1">
					<Input
						inputmode="url"
						id="credential-url-{index}"
						label={index === 0 ? 'Web' : `Další web ${index}`}
						placeholder="https://..."
						maxlength={2000}
						bind:value={form.urls[index]}
					/>
				</div>
				{#if index > 0}
					<IconButton
						icon="close"
						label="Odebrat další web {index}"
						onclick={() => form.urls.splice(index, 1)}
					/>
				{/if}
			</div>
		{/each}
		{#if form.urls.length < MAX_URLS}
			<Button variant="secondary" size="sm" icon="plus" onclick={() => form.urls.push('')}>
				Další web
			</Button>
		{/if}
	</div>

	<CategorySelect bind:selectedIds={form.categoryIds} />

	<div>
		<label for="credential-notes" class="block text-sm font-semibold">Poznámka</label>
		<textarea
			id="credential-notes"
			rows="3"
			maxlength={50_000}
			placeholder="např. záložní kódy, odpověď na kontrolní otázku"
			class="field mt-1.5 field-sizing-content max-h-64 min-h-20"
			bind:value={form.notes}></textarea>
	</div>

	{#each form.fields as field, index (index)}
		<fieldset class="bg-sunken space-y-3 rounded-lg p-3">
			<legend class="sr-only">Vlastní pole {index + 1}</legend>
			<Input
				id="field-label-{index}"
				label="Název pole"
				placeholder="např. PIN, zákaznické číslo"
				maxlength={100}
				bind:value={field.label}
			/>
			<Input
				id="field-value-{index}"
				label="Hodnota"
				type={field.hidden ? 'password' : 'text'}
				autocomplete="off"
				maxlength={5000}
				bind:value={field.value}
			/>
			<div class="flex items-center justify-between gap-3">
				<label class="flex min-h-11 items-center gap-2">
					<input type="checkbox" class="check" bind:checked={field.hidden} />
					Skrývat jako heslo
				</label>
				<IconButton
					icon="trash"
					label="Odebrat vlastní pole {index + 1}"
					onclick={() => form.fields.splice(index, 1)}
				/>
			</div>
		</fieldset>
	{/each}
	{#if totpOpen}
		<TotpInput bind:value={form.totp} />
	{/if}
	<div class="flex flex-wrap gap-2">
		{#if !totpOpen}
			<Button variant="secondary" size="sm" icon="clock" onclick={() => (totpOpen = true)}>
				Ověřovací kódy
			</Button>
		{/if}
		{#if form.fields.length < MAX_FIELDS}
			<Button
				variant="secondary"
				size="sm"
				icon="plus"
				onclick={() => form.fields.push({ label: '', value: '', hidden: false })}
			>
				Vlastní pole
			</Button>
		{/if}
	</div>

	{#if recipients.length > 0}
		<Callout>
			<p>Heslo sdílíte s: {recipients.join(', ')}. Uložením se změna projeví i u nich.</p>
		</Callout>
	{/if}
</FormModal>
