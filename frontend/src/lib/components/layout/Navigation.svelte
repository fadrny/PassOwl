<script lang="ts">
	import { session } from '#lib/session.svelte.ts';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Avatar from '../ui/Avatar.svelte';
	import AvatarUploadModal from '../modals/AvatarUploadModal.svelte';
	import MdHighlightOff from 'svelte-icons/md/MdHighlightOff.svelte';
	import MdPhotoFilter from 'svelte-icons/md/MdPhotoFilter.svelte';
	import MdLock from 'svelte-icons/md/MdLock.svelte';
	import MdDescription from 'svelte-icons/md/MdDescription.svelte';

	const LINKS = [
		{ href: '/dashboard/passwords', label: 'Hesla' },
		{ href: '/dashboard/notes', label: 'Poznámky' },
		{ href: '/dashboard/categories', label: 'Kategorie' },
		{ href: '/dashboard/contacts', label: 'Kontakty' },
		{ href: '/dashboard/settings', label: 'Nastavení' }
	];

	let showDropdown = $state(false);
	let showAvatarModal = $state(false);

	function handleLogout(event: Event) {
		event.preventDefault();
		event.stopPropagation();
		showDropdown = false;
		// Na přihlášení přesměruje layout
		session.logout();
	}

	function toggleDropdown(event: Event) {
		event.preventDefault();
		event.stopPropagation();
		showDropdown = !showDropdown;
	}

	function closeDropdown() {
		showDropdown = false;
	}

	function openAvatarModal(event: Event) {
		event.preventDefault();
		event.stopPropagation();
		showAvatarModal = true;
		closeDropdown();
	}

	function handleGoToLogs(event: Event) {
		event.preventDefault();
		event.stopPropagation();
		goto('/dashboard/admin/logs');
		closeDropdown();
	}

	// Globální listener pro zavření dropdownu při kliknutí mimo
	function handleDocumentClick(event: Event) {
		const target = event.target as HTMLElement;
		const dropdown = target.closest('.avatar-dropdown');
		if (!dropdown && showDropdown) {
			showDropdown = false;
		}
	}

	// Přidání/odebrání listeneru
	$effect(() => {
		if (showDropdown) {
			document.addEventListener('click', handleDocumentClick);
		} else {
			document.removeEventListener('click', handleDocumentClick);
		}

		return () => {
			document.removeEventListener('click', handleDocumentClick);
		};
	});
</script>

<nav class="bg-white shadow">
	<div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
		<div class="flex h-16 justify-between">
			<div class="flex items-center">
				<a href="/dashboard">
					<span class="text-xl font-semibold">🦉 PassOwl</span>
				</a>
			</div>
			<div class="flex items-center space-x-4">
				<span class="hidden text-gray-700 sm:inline">{session.username}</span>

				<!-- Avatar dropdown -->
				<div class="avatar-dropdown relative">
					<button
						onclick={toggleDropdown}
						class="flex items-center rounded-full p-1 transition-colors duration-150 hover:bg-gray-100"
						aria-expanded={showDropdown}
						aria-haspopup="true"
						aria-label="Nabídka účtu"
					>
						<Avatar username={session.username} url={session.user?.avatar_url} />
					</button>

					{#if showDropdown}
						<div
							class="absolute right-0 z-50 mt-2 w-48 rounded-md border border-gray-200 bg-white py-1 shadow-lg"
						>
							<button
								onclick={openAvatarModal}
								class="flex w-full items-center px-4 py-2 text-sm text-gray-700 transition-colors duration-150 hover:bg-gray-100"
							>
								<div class="icon-profile"><MdPhotoFilter /></div>
								Změnit obrázek
							</button>
							{#if session.isAdmin}
								<button
									onclick={handleGoToLogs}
									class="flex w-full items-center px-4 py-2 text-sm text-red-700 transition-colors duration-150 hover:bg-red-50"
								>
									<div class="icon-profile"><MdDescription /></div>
									Logy
								</button>
							{/if}
							<button
								onclick={() => session.lock()}
								class="flex w-full items-center px-4 py-2 text-sm text-gray-700 transition-colors duration-150 hover:bg-gray-100"
							>
								<div class="icon-profile"><MdLock /></div>
								Zamknout
							</button>
							<button
								onclick={handleLogout}
								class="flex w-full items-center px-4 py-2 text-sm text-red-700 transition-colors duration-150 hover:bg-red-50"
							>
								<div class="icon-logout"><MdHighlightOff /></div>
								Odhlásit se
							</button>
						</div>
					{/if}
				</div>
			</div>
		</div>
		<div class="-mb-px flex gap-6 overflow-x-auto">
			{#each LINKS as { href, label } (href)}
				{const active = $derived(page.url.pathname.startsWith(href))}
				<a
					{href}
					aria-current={active ? 'page' : undefined}
					class="border-b-2 py-3 text-sm font-medium whitespace-nowrap {active
						? 'border-indigo-600 text-indigo-600'
						: 'border-transparent text-gray-600 hover:border-gray-300 hover:text-gray-900'}"
				>
					{label}
				</a>
			{/each}
		</div>
	</div>
</nav>

<!-- Avatar upload modal -->
<AvatarUploadModal
	open={showAvatarModal}
	onClose={() => (showAvatarModal = false)}
	onAvatarUpdated={() => (showAvatarModal = false)}
/>
