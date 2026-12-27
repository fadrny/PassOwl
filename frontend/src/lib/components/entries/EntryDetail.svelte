<script lang="ts">
	import DetailField from './DetailField.svelte';
	import Button from '../ui/Button.svelte';
	import Callout from '../ui/Callout.svelte';
	import CategoryBadge from '../ui/CategoryBadge.svelte';
	import CopyButton from '../ui/CopyButton.svelte';
	import Icon from '../ui/Icon.svelte';
	import IconButton from '../ui/IconButton.svelte';
	import SecretText from '../ui/SecretText.svelte';
	import Tile from '../ui/Tile.svelte';
	import { askConfirm } from '#lib/confirm.svelte.ts';
	import type { Entry } from '#lib/entries.ts';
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
		onEdit: (credential: Credential) => void;
		onShare: (credential: Credential) => void;
	}

	let { entry, headingId, phone, onClose, onEdit, onShare }: Props = $props();

	const PROBLEMS = {
		'changed-key': 'Odesílatel má jiný klíč než dříve. Obsah skrýváme, dokud ho neověříte.',
		invalid: 'Podpis nesouhlasí. Heslo někdo změnil, nebo je poškozené.'
	};

	let password = $state('');

	const recipients = $derived(
		entry.kind === 'own'
			? vault.sharesOf(entry.item.id).map((share) => share.recipient.username)
			: []
	);
	const problem = $derived(
		entry.kind === 'shared'
			? entry.item.problem && PROBLEMS[entry.item.problem]
			: entry.item.broken
				? 'Záznam nelze dešifrovat. Data jsou poškozená, nebo je někdo změnil.'
				: undefined
	);

	const reveal = () =>
		entry.kind === 'own' ? vault.revealPassword(entry.item) : vault.revealShared(entry.item);

	async function toggle() {
		try {
			password = password ? '' : await reveal();
		} catch (error) {
			toasts.error(error, 'Heslo se nepodařilo dešifrovat');
		}
	}

	async function remove() {
		const agreed = await askConfirm(
			entry.kind === 'own'
				? {
						title: 'Smazat heslo?',
						text: recipients.length
							? `„${entry.title}“ zmizí i lidem, se kterými ho sdílíte. Akci nelze vrátit.`
							: `„${entry.title}“ se smaže natrvalo.`,
						action: 'Smazat',
						danger: true
					}
				: {
						title: 'Odebrat sdílené heslo?',
						text: `Heslo „${entry.title}“ zmizí z vašeho seznamu. Zpátky vám ho může nasdílet jen ${entry.item.sender}.`,
						action: 'Odebrat',
						danger: true
					}
		);
		if (!agreed) return;
		try {
			if (entry.kind === 'own') await vault.deleteCredential(entry.item.id);
			else await vault.removeShare(entry.item.id);
			onClose();
		} catch (error) {
			toasts.error(error, 'Heslo se nepodařilo smazat');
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
{:else}
	<dl class="divide-line border-line divide-y border-y">
		{#if entry.username}
			<DetailField label="Uživatelské jméno">
				{entry.username}
				{#snippet actions()}
					<CopyButton label="Kopírovat uživatelské jméno" value={entry.username} />
				{/snippet}
			</DetailField>
		{/if}
		<DetailField label="Heslo">
			{#if password}
				<SecretText value={password} />
			{:else}
				<span class="tracking-widest" aria-label="skryté">••••••••••</span>
			{/if}
			{#snippet actions()}
				<IconButton
					icon={password ? 'eyeOff' : 'eye'}
					label={password ? 'Skrýt heslo' : 'Zobrazit heslo'}
					onclick={toggle}
				/>
				<CopyButton label="Kopírovat heslo" value={reveal} secret />
			{/snippet}
		</DetailField>
		{#if entry.url}
			{const safe = $derived(toSafeUrl(entry.url))}
			<DetailField label="Web">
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
					{entry.url}
				{/if}
				{#snippet actions()}
					<CopyButton label="Kopírovat adresu" value={entry.url} />
				{/snippet}
			</DetailField>
		{/if}
		{#if recipients.length > 0}
			<DetailField label="Sdílíte s">{recipients.join(', ')}</DetailField>
		{/if}
	</dl>
{/if}

<div class="flex flex-wrap items-center gap-3 p-4">
	{#if entry.kind === 'own' && !problem}
		{const credential = $derived(entry.item)}
		<Button icon="edit" onclick={() => onEdit(credential)}>Upravit</Button>
		<Button icon="share" variant="secondary" onclick={() => onShare(credential)}>Sdílet</Button>
	{/if}
	<span class="text-danger-ink ml-auto">
		<IconButton
			icon="trash"
			tone=""
			label={entry.kind === 'own' ? 'Smazat heslo' : 'Odebrat ze seznamu'}
			onclick={remove}
		/>
	</span>
</div>
<p class="text-muted px-4 pb-4 text-sm">
	Upraveno {formatDate(entry.updatedAt)}, vytvořeno {formatDate(entry.createdAt)}
</p>
