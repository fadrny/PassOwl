<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import EntryDetail from '#lib/components/entries/EntryDetail.svelte';
	import EntryList from '#lib/components/entries/EntryList.svelte';
	import PageHeader from '#lib/components/layout/PageHeader.svelte';
	import CredentialModal from '#lib/components/modals/CredentialModal.svelte';
	import ShareModal from '#lib/components/modals/ShareModal.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import FilterChips from '#lib/components/ui/FilterChips.svelte';
	import Icon from '#lib/components/ui/Icon.svelte';
	import SearchField from '#lib/components/ui/SearchField.svelte';
	import { getSafeColor } from '#lib/config/category-colors.ts';
	import { contacts } from '#lib/contacts.svelte.ts';
	import { type Entry, type Filter, type Sort, selectEntries, toEntries } from '#lib/entries.ts';
	import type { CredentialSecret } from '#lib/record.ts';
	import { type Credential, vault } from '#lib/vault.svelte.ts';

	const headingId = $props.id();
	const wide = new MediaQuery('(min-width: 1024px)', true);

	let search = $state('');
	let chosenFilter = $state<Filter>('all');
	let sort = $state<Sort>('title');
	let editing: { credential: Credential; secret: CredentialSecret } | 'new' | null =
		$state.raw(null);
	let sharing: Credential | null = $state.raw(null);
	let list: HTMLElement | undefined = $state();
	let openedHere = false;

	const entries = $derived(
		toEntries(vault.credentials, vault.received, vault.categories, (id) => contacts.isFavorite(id))
	);
	const filters = $derived([
		{ value: 'all' as Filter, label: 'Vše' },
		...(entries.some((entry) => entry.favorite)
			? [{ value: 'favorite' as Filter, label: 'Oblíbené' }]
			: []),
		...(vault.received.length ? [{ value: 'shared' as Filter, label: 'Sdílené se mnou' }] : []),
		...vault.categories.map(({ id, name, color }) => ({
			value: `category:${id}` as Filter,
			label: name,
			color: getSafeColor(color)
		}))
	]);
	// Smazaná kategorie nesmí nechat seznam prázdný
	const filter = $derived(
		filters.some(({ value }) => value === chosenFilter) ? chosenFilter : 'all'
	);
	const visible = $derived(selectEntries(entries, { search, filter, sort }));
	const opened = $derived(entries.find((entry) => entry.key === page.state.open));

	const setOpen = (key: string | undefined, replace: boolean) =>
		goto(page.url.pathname, { state: key ? { open: key } : {}, shallow: true, replace });

	/** Otevření je krok v historii, takže detail na telefonu zavře i systémové Zpět. */
	async function open(entry: Entry) {
		if (entry.key === page.state.open) return;
		const replace = page.state.open !== undefined;
		await setOpen(entry.key, replace);
		if (!replace) openedHere = true;
	}

	function close() {
		const key = page.state.open;
		if (openedHere) history.back();
		else setOpen(undefined, true);
		openedHere = false;
		focusEntry(visible.findIndex((entry) => entry.key === key));
	}

	function focusEntry(index: number) {
		list?.querySelectorAll<HTMLElement>('[data-entry]')[index]?.focus();
	}

	function handleKey(event: KeyboardEvent) {
		if (document.querySelector('dialog[open]')) return;
		if (event.key === 'Escape' && opened) return close();
		if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
		const target = event.target as HTMLElement;
		const inSearch = target.id === 'vault-search';
		if (!inSearch && !target.matches('[data-entry]')) return;
		event.preventDefault();
		const items = [...(list?.querySelectorAll<HTMLElement>('[data-entry]') ?? [])];
		const next = items.indexOf(target) + (event.key === 'ArrowDown' ? 1 : -1);
		if (next < 0) document.getElementById('vault-search')?.focus();
		else focusEntry(next);
	}

	/** Na telefonu je detail samostatná obrazovka: dialog udrží fokus a skryje seznam. */
	function showFullScreen(dialog: HTMLDialogElement) {
		dialog.showModal();
		return () => dialog.close();
	}
</script>

<svelte:head>
	<title>Hesla - PassOwl</title>
</svelte:head>

<svelte:window onkeydown={handleKey} />

{#snippet detail(entry: Entry, phone: boolean)}
	{#key `${entry.key}:${entry.updatedAt}`}
		<EntryDetail
			{entry}
			{headingId}
			{phone}
			onClose={close}
			onEdit={(credential, secret) => (editing = { credential, secret })}
			onShare={(item) => (sharing = item)}
		/>
	{/key}
{/snippet}

<PageHeader title="Hesla" buttonText="Přidat nové heslo" onButtonClick={() => (editing = 'new')} />

{#if entries.length === 0}
	<div class="card mt-5">
		<EmptyState
			art={['key', 'padlock']}
			title="Zatím tu nejsou žádná hesla"
			text="Přidejte první, nebo si přeneste všechna najednou z prohlížeče či jiného správce."
		>
			<Button icon="plus" onclick={() => (editing = 'new')}>Přidat heslo</Button>
			<Button variant="secondary" icon="download" href="/dashboard/settings/backups">
				Přenést hesla
			</Button>
		</EmptyState>
	</div>
{:else}
	<div class="mt-5 space-y-3">
		<div class="flex gap-3">
			<SearchField label="Hledat v heslech" bind:value={search} />
			<label class="shrink-0">
				<span class="sr-only">Řazení</span>
				<select class="field max-sm:w-40" bind:value={sort}>
					<option value="title">Podle názvu</option>
					<option value="updated">Naposledy upravené</option>
					<option value="created">Nejnovější</option>
				</select>
			</label>
		</div>
		{#if filters.length > 1}
			<FilterChips
				label="Filtr"
				{filters}
				value={filter}
				onChange={(next) => (chosenFilter = next)}
			/>
		{/if}
	</div>

	<div class="mt-4 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-start lg:gap-6">
		<div bind:this={list}>
			<p class="sr-only" role="status">Zobrazeno hesel: {visible.length}</p>
			{#if visible.length}
				<EntryList entries={visible} openKey={opened?.key} onOpen={open} />
			{:else}
				<div class="card">
					<EmptyState
						art={['lamp', 'astrolabe']}
						title="Nic nenalezeno"
						text="Zkuste jiný výraz nebo zrušte filtr."
					>
						<Button
							variant="secondary"
							onclick={() => {
								search = '';
								chosenFilter = 'all';
							}}
						>
							Zobrazit vše
						</Button>
					</EmptyState>
				</div>
			{/if}
		</div>

		{#if wide.current}
			<section
				class="card sticky top-4 max-h-[calc(100dvh-2rem)] overflow-y-auto"
				aria-labelledby={opened ? headingId : undefined}
				aria-label={opened ? undefined : 'Detail hesla'}
			>
				{#if opened}
					{@render detail(opened, false)}
				{:else}
					<div class="text-muted px-6 py-16 text-center">
						<p>Vyberte heslo ze seznamu.</p>
						<p class="mt-2 text-sm">
							Hledání otevřete odkudkoli klávesou <kbd class="border-ink border px-1.5 py-0.5">
								/
							</kbd>
							nebo <kbd class="border-ink border px-1.5 py-0.5">Ctrl K</kbd>, seznamem projdete
							šipkami.
						</p>
					</div>
				{/if}
			</section>
		{:else if opened}
			<dialog
				{@attach showFullScreen}
				class="bg-surface text-ink m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto pt-[env(safe-area-inset-top)]"
				aria-labelledby={headingId}
				oncancel={(event) => {
					event.preventDefault();
					close();
				}}
			>
				{@render detail(opened, true)}
			</dialog>
		{/if}
	</div>
{/if}

{#if vault.trashedCredentials.length > 0}
	<p class="mt-4 text-sm">
		<a href="/dashboard/trash" class="link inline-flex min-h-11 items-center gap-2">
			<Icon name="trash" class="size-4" /> Smazaná hesla v koši ({vault.trashedCredentials.length})
		</a>
	</p>
{/if}

{#if editing}
	<CredentialModal
		edited={editing === 'new' ? undefined : editing}
		onClose={() => (editing = null)}
	/>
{/if}
{#if sharing}
	<ShareModal credential={sharing} onClose={() => (sharing = null)} />
{/if}
