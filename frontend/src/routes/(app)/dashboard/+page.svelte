<script lang="ts">
	import { goto } from '$app/navigation';
	import Button from '#lib/components/ui/Button.svelte';
	import Icon from '#lib/components/ui/Icon.svelte';
	import StarChart from '#lib/components/ui/StarChart.svelte';
	import Tile from '#lib/components/ui/Tile.svelte';
	import { contacts } from '#lib/contacts.svelte.ts';
	import { type Entry, selectEntries, toEntries } from '#lib/entries.ts';
	import { session } from '#lib/session.svelte.ts';
	import { plural } from '#lib/utils/format.ts';
	import { vault } from '#lib/vault.svelte.ts';

	const BACKUP_DAYS = 90;

	const entries = $derived(
		toEntries(vault.credentials, vault.received, vault.categories, (id) => contacts.isFavorite(id))
	);
	const lists = $derived(
		[
			{
				title: 'Oblíbené',
				items: selectEntries(entries, { search: '', filter: 'favorite', sort: 'title' }).slice(0, 8)
			},
			{
				title: 'Naposledy upravené',
				items: selectEntries(entries, { search: '', filter: 'all', sort: 'updated' }).slice(0, 5)
			}
		].filter(({ items }) => items.length > 0)
	);
	const isEmpty = $derived(vault.credentials.length + vault.notes.length === 0);

	const counts = $derived([
		{
			href: '/dashboard/passwords',
			count: vault.credentials.length,
			label: plural(vault.credentials.length, 'heslo', 'hesla', 'hesel')
		},
		{
			href: '/dashboard/notes',
			count: vault.notes.length,
			label: plural(vault.notes.length, 'poznámka', 'poznámky', 'poznámek')
		},
		{
			href: '/dashboard/categories',
			count: vault.categories.length,
			label: plural(vault.categories.length, 'kategorie', 'kategorie', 'kategorií')
		}
	]);

	const backupIsFresh = $derived(
		contacts.backupAt !== undefined &&
			Date.now() - Date.parse(contacts.backupAt) < BACKUP_DAYS * 86_400_000
	);
	const tasks = $derived(
		[
			{
				done: Boolean(session.user?.recovery_created_at),
				title: 'Uložte si záchranný kód',
				text: 'Bez něj zapomenuté hlavní heslo znamená ztrátu všech dat.',
				href: '/dashboard/settings/security'
			},
			{
				done: Boolean(session.user?.passkey_count),
				title: 'Odemykejte otiskem nebo obličejem',
				text: 'Přidejte si přístupový klíč a hlavní heslo zadávejte jen výjimečně.',
				href: '/dashboard/settings/security'
			},
			{
				done: Boolean(session.user?.two_factor),
				title: 'Zapněte ověření druhým krokem',
				text: 'Uhodnuté heslo pak samo k přihlášení nestačí.',
				href: '/dashboard/settings/security'
			},
			{
				done: backupIsFresh,
				title: contacts.backupAt ? 'Obnovte zálohu' : 'Stáhněte si zálohu',
				text: 'Zašifrovaný soubor vám zůstane, i kdyby tento server zmizel.',
				href: '/dashboard/settings/backups'
			}
		].filter((task) => !task.done)
	);

	const openEntry = (entry: Entry) => goto('/dashboard/passwords', { state: { open: entry.key } });
</script>

<svelte:head>
	<title>Přehled - PassOwl</title>
</svelte:head>

<section
	class="bg-night text-on-night border-ink grid items-center gap-6 border-2 p-5 sm:p-8 md:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]"
>
	<div>
		{#if isEmpty}
			<h1 class="font-display text-5xl leading-none font-bold sm:text-6xl">Vítejte v PassOwl!</h1>
			<p class="mt-4 max-w-prose text-lg">
				Trezor je připravený a prázdný. Začněte prvním heslem, nebo si přeneste všechna z prohlížeče
				či jiného správce.
			</p>
			<div class="mt-6 flex flex-wrap gap-3">
				<Button href="/dashboard/passwords" icon="plus" variant="secondary">
					Přidat první heslo
				</Button>
				<Button href="/dashboard/settings/backups" icon="download" variant="secondary">
					Přenést hesla
				</Button>
			</div>
		{:else}
			<h1 class="font-display text-5xl leading-none font-bold wrap-break-word sm:text-6xl">
				Vítejte, {session.username}
			</h1>
			<ul class="mt-6 flex flex-wrap gap-x-8 gap-y-2 sm:mt-10">
				{#each counts as { href, count, label } (href)}
					<li>
						<a {href} class="hover:text-gold block">
							<span class="font-display block text-7xl leading-none font-bold">{count}</span>
							<span class="underline underline-offset-4">{label}</span>
						</a>
					</li>
				{/each}
			</ul>
		{/if}
	</div>
	<StarChart {entries} class="mx-auto w-full max-w-88" />
</section>

<div class="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:items-start">
	{#if lists.length > 0}
		<div class="min-w-0 space-y-5">
			{#each lists as { title, items } (title)}
				<section class="card overflow-hidden" aria-label={title}>
					<h2 class="border-ink font-display border-b-2 px-5 pt-3 pb-2 text-2xl font-bold">
						{title}
					</h2>
					<ul class="divide-line divide-y">
						{#each items as entry (entry.key)}
							<li>
								<button
									type="button"
									class="hover:bg-sunken flex min-h-14 w-full items-center gap-3 px-5 py-2 text-left"
									onclick={() => openEntry(entry)}
								>
									<Tile title={entry.title} />
									<span class="min-w-0 flex-1">
										<span class="block truncate font-semibold">{entry.title}</span>
										<span class="text-muted block truncate text-sm">
											{entry.kind === 'shared' ? `od ${entry.item.sender}` : entry.username}
										</span>
									</span>
									<Icon name="chevron" class="text-muted size-4" />
								</button>
							</li>
						{/each}
					</ul>
				</section>
			{/each}
		</div>{/if}

	{#if !isEmpty}
		<section class="card overflow-hidden" aria-labelledby="tasks-heading">
			<h2
				id="tasks-heading"
				class="border-ink font-display border-b-2 px-5 pt-3 pb-2 text-2xl font-bold"
			>
				Ať o nic nepřijdete
			</h2>
			{#if tasks.length === 0}
				<p class="text-ok-ink flex items-center gap-3 px-5 pb-5">
					<Icon name="shield" /> Všechno důležité máte hotové.
				</p>
			{:else}
				<ul class="divide-line divide-y">
					{#each tasks as { title, text, href } (title)}
						<li>
							<a {href} class="hover:bg-sunken flex items-center gap-3 px-5 py-3">
								<span class="min-w-0 flex-1">
									<span class="text-accent-ink block font-semibold">{title}</span>
									<span class="text-muted block text-sm">{text}</span>
								</span>
								<Icon name="chevron" class="text-muted size-4" />
							</a>
						</li>
					{/each}
				</ul>
			{/if}
		</section>
	{/if}
</div>
