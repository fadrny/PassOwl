<script lang="ts">
	import { goto } from '$app/navigation';
	import Button from '#lib/components/ui/Button.svelte';
	import Icon from '#lib/components/ui/Icon.svelte';
	import Tile from '#lib/components/ui/Tile.svelte';
	import type { IconName } from '#lib/components/ui/icons.ts';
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

	const cards = $derived<{ href: string; icon: IconName; tone: string; text: string }[]>([
		{
			href: '/dashboard/passwords',
			icon: 'key',
			tone: 'bg-accent-soft text-accent-ink',
			text: `${vault.credentials.length} ${plural(vault.credentials.length, 'heslo', 'hesla', 'hesel')}`
		},
		{
			href: '/dashboard/notes',
			icon: 'note',
			tone: 'bg-ok-soft text-ok-ink',
			text: `${vault.notes.length} ${plural(vault.notes.length, 'poznámka', 'poznámky', 'poznámek')}`
		},
		{
			href: '/dashboard/categories',
			icon: 'folder',
			tone: 'bg-warn-soft text-warn-ink',
			text: `${vault.categories.length} ${plural(vault.categories.length, 'kategorie', 'kategorie', 'kategorií')}`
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

{#if isEmpty}
	<div class="border-line rounded-xl border-4 border-dashed p-6 sm:p-10">
		<h1 class="text-3xl font-bold">Vítejte v PassOwl!</h1>
		<p class="text-muted mt-2 max-w-prose text-lg">
			Trezor je připravený a prázdný. Začněte prvním heslem, nebo si přeneste všechna z prohlížeče
			či jiného správce.
		</p>
		<div class="mt-6 flex flex-wrap gap-3">
			<Button href="/dashboard/passwords" icon="plus">Přidat první heslo</Button>
			<Button href="/dashboard/settings/backups" icon="download" variant="secondary">
				Přenést hesla
			</Button>
		</div>
	</div>
{:else}
	<h1 class="text-2xl font-bold">Vítejte, {session.username}</h1>
{/if}

<ul class="mt-5 grid grid-cols-3 gap-3 sm:gap-5">
	{#each cards as { href, icon, tone, text } (href)}
		<li>
			<a
				{href}
				class="card hover:shadow-float flex h-full flex-col gap-3 p-3 transition-shadow sm:flex-row sm:items-center sm:p-5"
			>
				<span class="flex size-11 shrink-0 items-center justify-center rounded-lg {tone}">
					<Icon name={icon} class="size-6" />
				</span>
				<span class="font-semibold sm:text-lg">{text}</span>
			</a>
		</li>
	{/each}
</ul>

<div class="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:items-start">
	{#if lists.length > 0}
		<div class="min-w-0 space-y-5">
			{#each lists as { title, items } (title)}
				<section class="card overflow-hidden" aria-label={title}>
					<h2 class="px-5 pt-4 pb-2 text-lg font-bold">{title}</h2>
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
			<h2 id="tasks-heading" class="px-5 pt-4 pb-2 text-lg font-bold">Ať o nic nepřijdete</h2>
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
