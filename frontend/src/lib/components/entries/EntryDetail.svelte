<script lang="ts">
	import { onMount } from 'svelte';
	import DetailField from './DetailField.svelte';
	import PasswordHistory from './PasswordHistory.svelte';
	import SecretField from './SecretField.svelte';
	import Button from '../ui/Button.svelte';
	import Callout from '../ui/Callout.svelte';
	import CategoryBadge from '../ui/CategoryBadge.svelte';
	import CopyButton from '../ui/CopyButton.svelte';
	import Icon from '../ui/Icon.svelte';
	import IconButton from '../ui/IconButton.svelte';
	import Tile from '../ui/Tile.svelte';
	import TotpCode from '../ui/TotpCode.svelte';
	import { askConfirm } from '#lib/confirm.svelte.ts';
	import { contacts } from '#lib/contacts.svelte.ts';
	import { parseTotp, totpCode } from '#lib/crypto/totp.ts';
	import { type Entry, credentialId } from '#lib/entries.ts';
	import type { CredentialSecret } from '#lib/record.ts';
	import { toasts } from '#lib/toast.svelte.ts';
	import { formatDate } from '#lib/utils/format.ts';
	import { displayUrl, toSafeUrl } from '#lib/utils/safe-url.ts';
	import { type Credential, vault } from '#lib/vault.svelte.ts';

	interface Props {
		entry: Entry;
		headingId: string;
		/** Na telefonu detail zakrývá seznam, zavírá se šipkou zpět. */
		phone: boolean;
		onClose: () => void;
		onEdit: (credential: Credential, secret: CredentialSecret) => void;
		onShare: (credential: Credential) => void;
	}

	let { entry, headingId, phone, onClose, onEdit, onShare }: Props = $props();

	const PROBLEMS = {
		'changed-key': 'Odesílatel má jiný klíč než dříve. Obsah skrýváme, dokud ho neověříte.',
		invalid: 'Podpis nesouhlasí. Heslo někdo změnil, nebo je poškozené.'
	};

	let secret = $state.raw<CredentialSecret | null>(null);
	let failed = $state(false);

	const recipients = $derived(
		entry.kind === 'own'
			? vault.sharesOf(entry.item.id).map((share) => share.recipient.username)
			: []
	);
	const problem = $derived(
		entry.kind === 'shared'
			? entry.item.problem
				? PROBLEMS[entry.item.problem]
				: failed && PROBLEMS.invalid
			: entry.item.broken
				? 'Záznam nelze dešifrovat. Data jsou poškozená, nebo je někdo změnil.'
				: failed
					? 'Obsah záznamu nelze dešifrovat. Data jsou poškozená, nebo je někdo změnil.'
					: undefined
	);
	const totp = $derived(secret && parseTotp(secret.totp));
	const hiddenFromRecipients = $derived(
		entry.kind === 'own' &&
			!entry.item.shareExtras &&
			secret !== null &&
			(secret.notes !== '' || secret.totp !== '' || secret.fields.length > 0)
	);

	onMount(async () => {
		if (problem) return;
		try {
			secret = await vault.open(entry);
		} catch {
			failed = true;
		}
	});

	async function toggleFavorite() {
		try {
			await contacts.setFavorite([credentialId(entry)], !entry.favorite);
		} catch (error) {
			toasts.error(error, 'Oblíbené se nepodařilo uložit');
		}
	}

	/** Vlastní heslo jde do koše a dá se vrátit, proto se ptáme jen při sdílení. */
	async function trash(credential: Credential) {
		const agreed =
			!recipients.length ||
			(await askConfirm({
				title: 'Přesunout do koše?',
				text: `„${entry.title}“ zmizí i lidem, se kterými ho sdílíte: ${recipients.join(', ')}. Obnovením z koše se jim vrátí.`,
				action: 'Přesunout do koše',
				danger: true
			}));
		if (!agreed) return;
		await vault.trashCredential(credential);
		toasts.show(`„${credential.title}“ je v koši.`, {
			label: 'Vrátit',
			run: () => vault.restoreCredential(credential)
		});
		onClose();
	}

	async function leaveShare(id: number, sender: string) {
		const agreed = await askConfirm({
			title: 'Odebrat sdílené heslo?',
			text: `Heslo „${entry.title}“ zmizí z vašeho seznamu. Zpátky vám ho může nasdílet jen ${sender}.`,
			action: 'Odebrat',
			danger: true
		});
		if (!agreed) return;
		await vault.removeShare(id);
		onClose();
	}

	async function remove() {
		try {
			if (entry.kind === 'own') await trash(entry.item);
			else await leaveShare(entry.item.id, entry.item.sender);
		} catch (error) {
			toasts.error(error, 'Heslo se nepodařilo odebrat');
		}
	}
</script>

<div class="flex items-center gap-3 p-4 {phone ? 'pt-2 pl-2' : ''}">
	{#if phone}
		<IconButton icon="back" label="Zpět na seznam" onclick={onClose} />
	{/if}
	<Tile title={entry.title} class="size-12 text-xl" />
	<div class="min-w-0 flex-1">
		<h2 id={headingId} class="text-xl font-bold wrap-break-word">{entry.title}</h2>
		{#if entry.kind === 'shared'}
			<p class="text-accent-ink mt-1 text-sm font-semibold">Sdílí s vámi {entry.item.sender}</p>
		{:else if entry.category}
			<div class="mt-1">
				<CategoryBadge name={entry.category.name} color={entry.category.color} />
			</div>
		{/if}
	</div>
	<IconButton
		icon="star"
		filled={entry.favorite}
		tone={entry.favorite ? 'text-moon' : 'text-muted'}
		label={entry.favorite ? 'Odebrat z oblíbených' : 'Přidat do oblíbených'}
		onclick={toggleFavorite}
	/>
	{#if !phone}
		<IconButton icon="close" label="Zavřít detail" onclick={onClose} />
	{/if}
</div>

{#if problem}
	<div class="px-4 pb-4">
		<Callout kind="danger">
			<p>{problem}</p>
			{#if entry.kind === 'shared' && entry.item.problem === 'changed-key'}
				<a href="/dashboard/contacts" class="font-semibold underline">Ověřit kontakt</a>
			{/if}
		</Callout>
	</div>
{:else if secret}
	<dl class="divide-line border-line divide-y border-y">
		{#if entry.username}
			<DetailField label="Uživatelské jméno">
				{entry.username}
				{#snippet actions()}
					<CopyButton label="Kopírovat uživatelské jméno" value={entry.username} />
				{/snippet}
			</DetailField>
		{/if}
		<SecretField label="Heslo" what="heslo" value={secret.password} />
		{#if totp}
			{const key = $derived(totp)}
			<DetailField label="Ověřovací kód">
				<TotpCode totp={key} />
				{#snippet actions()}
					<CopyButton
						label="Kopírovat ověřovací kód"
						value={() => totpCode(key, Date.now())}
						secret
					/>
				{/snippet}
			</DetailField>
		{/if}
		{#each entry.urls as url, index (index)}
			{const safe = $derived(toSafeUrl(url))}
			<DetailField label={index === 0 ? 'Web' : 'Další web'}>
				{#if safe}
					<a
						href={safe}
						target="_blank"
						rel="noopener noreferrer"
						class="link inline-flex max-w-full items-center gap-1.5"
					>
						<span class="truncate">{displayUrl(safe)}</span>
						<Icon name="external" class="size-4" />
						<span class="sr-only">(otevře novou kartu)</span>
					</a>
				{:else}
					{url}
				{/if}
				{#snippet actions()}
					<CopyButton label="Kopírovat adresu" value={url} />
				{/snippet}
			</DetailField>
		{/each}
		{#each secret.fields as field, index (index)}
			{const label = $derived(field.label || 'Vlastní pole')}
			{#if field.hidden}
				<SecretField {label} what="pole {label}" value={field.value} />
			{:else}
				<DetailField {label}>
					<span class="whitespace-pre-wrap">{field.value}</span>
					{#snippet actions()}
						<CopyButton label="Kopírovat pole {label}" value={field.value} />
					{/snippet}
				</DetailField>
			{/if}
		{/each}
		{#if secret.notes}
			{const notes = $derived(secret.notes)}
			<DetailField label="Poznámka">
				<span class="whitespace-pre-wrap">{notes}</span>
				{#snippet actions()}
					<CopyButton label="Kopírovat poznámku" value={notes} />
				{/snippet}
			</DetailField>
		{/if}
		{#if recipients.length > 0}
			<DetailField label="Sdílíte s">
				{recipients.join(', ')}
				{#if hiddenFromRecipients}
					<span class="text-muted block text-sm">
						Poznámku, vlastní pole a ověřovací kódy nevidí.
					</span>
				{/if}
			</DetailField>
		{/if}
	</dl>
	{#if entry.kind === 'own' && secret.history.length > 0}
		<PasswordHistory credential={entry.item} history={secret.history} />
	{/if}
{/if}

<p class="text-muted px-4 py-3 text-sm">
	Upraveno {formatDate(entry.updatedAt)}, vytvořeno {formatDate(entry.createdAt)}
</p>
<!-- V dlouhém záznamu zůstanou tlačítka na dosah -->
<div
	class="border-line bg-surface sticky bottom-0 flex flex-wrap items-center gap-3 border-t px-4 py-3"
>
	{#if entry.kind === 'own' && secret && !problem}
		{const credential = $derived(entry.item)}
		{const current = $derived(secret)}
		<Button icon="edit" onclick={() => onEdit(credential, current)}>Upravit</Button>
		<Button icon="share" variant="secondary" onclick={() => onShare(credential)}>Sdílet</Button>
	{/if}
	<span class="text-danger-ink ml-auto">
		<IconButton
			icon="trash"
			tone=""
			label={entry.kind === 'own' ? 'Přesunout do koše' : 'Odebrat ze seznamu'}
			onclick={remove}
		/>
	</span>
</div>
