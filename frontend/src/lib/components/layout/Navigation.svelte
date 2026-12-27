<script lang="ts">
	import { page } from '$app/state';
	import AccountMenu from './AccountMenu.svelte';
	import Modal from '../modals/Modal.svelte';
	import Avatar from '../ui/Avatar.svelte';
	import Icon from '../ui/Icon.svelte';
	import IconButton from '../ui/IconButton.svelte';
	import Owl from '../ui/Owl.svelte';
	import type { IconName } from '../ui/icons.ts';
	import { session } from '#lib/session.svelte.ts';

	interface Link {
		href: string;
		label: string;
		icon: IconName;
		/** Na telefonu je v okně Více. */
		secondary?: boolean;
	}

	const LINKS: Link[] = [
		{ href: '/dashboard/passwords', label: 'Hesla', icon: 'key' },
		{ href: '/dashboard/notes', label: 'Poznámky', icon: 'note' },
		{ href: '/dashboard/categories', label: 'Kategorie', icon: 'folder', secondary: true },
		{ href: '/dashboard/contacts', label: 'Kontakty', icon: 'users' },
		{ href: '/dashboard/settings', label: 'Nastavení', icon: 'settings', secondary: true }
	];

	let menuOpen = $state(false);
	let moreOpen = $state(false);
	let menu: HTMLElement;

	const isActive = (href: string) => page.url.pathname.startsWith(href);
	const tab =
		'flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold';
</script>

<svelte:window
	onpointerdown={(event) => {
		if (menuOpen && !menu.contains(event.target as Node)) menuOpen = false;
	}}
	onkeydown={(event) => {
		if (event.key === 'Escape') menuOpen = false;
	}}
/>

<header class="bg-surface border-ink border-b-2">
	<div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
		<div class="flex h-14 items-center justify-between md:h-16">
			<a
				href="/dashboard"
				class="font-display flex min-h-11 items-center gap-2.5 text-3xl font-bold"
			>
				<Owl />
				PassOwl
			</a>

			<div class="md:hidden">
				<IconButton icon="lock" label="Zamknout trezor" onclick={() => session.lock()} />
			</div>
			<div bind:this={menu} class="relative hidden md:block">
				<button
					type="button"
					class="hover:bg-sunken flex min-h-11 items-center gap-3 px-2"
					aria-expanded={menuOpen}
					onclick={() => (menuOpen = !menuOpen)}
				>
					<span class="sr-only">Nabídka účtu</span>
					{session.username}
					<Avatar username={session.username} url={session.user?.avatar_url} />
				</button>
				{#if menuOpen}
					<div class="raised absolute! right-0 z-30 mt-1 w-60 p-1.5">
						<AccountMenu onChoose={() => (menuOpen = false)} />
					</div>
				{/if}
			</div>
		</div>

		<nav class="-mb-0.5 hidden gap-1 md:flex" aria-label="Hlavní">
			{#each LINKS as { href, label } (href)}
				<a
					{href}
					aria-current={isActive(href) ? 'page' : undefined}
					class="border-2 border-b-0 px-4 pt-2.5 pb-3 font-semibold {isActive(href)
						? 'border-ink bg-ground text-ink'
						: 'text-muted hover:bg-sunken hover:text-ink border-transparent'}"
				>
					{label}
				</a>
			{/each}
		</nav>
	</div>
</header>

<nav
	class="border-ink bg-surface fixed inset-x-0 bottom-0 z-20 flex border-t-2 pb-[env(safe-area-inset-bottom)] md:hidden"
	aria-label="Hlavní"
>
	{#each LINKS.filter((link) => !link.secondary) as { href, label, icon } (href)}
		<a
			{href}
			aria-current={isActive(href) ? 'page' : undefined}
			class="{tab} {isActive(href) ? 'bg-accent text-on-accent' : 'text-muted'}"
		>
			<Icon name={icon} class="size-6" />
			{label}
		</a>
	{/each}
	<button
		type="button"
		class="{tab} {LINKS.some((link) => link.secondary && isActive(link.href))
			? 'bg-accent text-on-accent'
			: 'text-muted'}"
		aria-haspopup="dialog"
		onclick={() => (moreOpen = true)}
	>
		<Icon name="more" class="size-6" />
		Více
	</button>
</nav>

{#if moreOpen}
	<Modal title={session.username} onClose={() => (moreOpen = false)}>
		<div class="-mx-3">
			{#each LINKS.filter((link) => link.secondary) as { href, label, icon } (href)}
				<a
					{href}
					class="hover:bg-sunken flex min-h-11 items-center gap-3 px-3"
					onclick={() => (moreOpen = false)}
				>
					<Icon name={icon} class="text-muted size-5" />
					{label}
				</a>
			{/each}
			<AccountMenu onChoose={() => (moreOpen = false)} />
		</div>
	</Modal>
{/if}
