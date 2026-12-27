<script lang="ts">
	import { type Snippet, untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import LockScreen from '#lib/components/forms/LockScreen.svelte';
	import Navigation from '#lib/components/layout/Navigation.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import ErrorMessage from '#lib/components/ui/ErrorMessage.svelte';
	import { session } from '#lib/session.svelte.ts';
	import { vault } from '#lib/vault.svelte.ts';

	let { children }: { children: Snippet } = $props();

	$effect(() => {
		if (session.status === 'anonymous') goto('/login', { replace: true });
		if (session.status === 'unlocked') untrack(() => vault.load());
	});
</script>

<svelte:head>
	<title>Dashboard - PassOwl</title>
</svelte:head>

{#if session.status === 'locked'}
	<LockScreen />
{:else if session.status === 'unlocked'}
	<Navigation />

	<main class="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
		{#if vault.error}
			<div class="mb-6 space-y-3">
				<ErrorMessage message={vault.error} />
				<Button variant="secondary" onclick={() => vault.load()}>Zkusit znovu</Button>
			</div>
		{/if}
		{#if vault.loaded}
			{@render children()}
		{:else if !vault.error}
			<div class="flex items-center justify-center py-12" role="status">
				<div class="h-8 w-8 animate-spin rounded-full border-b-2 border-indigo-600"></div>
				<span class="ml-3 text-gray-600">Dešifrování trezoru...</span>
			</div>
		{/if}
	</main>

	{#if session.secondsToLock > 0}
		<div
			class="fixed right-4 bottom-4 z-50 rounded-lg border border-yellow-300 bg-yellow-50 p-4 text-sm text-yellow-900 shadow-lg"
			role="alert"
		>
			<p class="mb-2">
				Pro nečinnost se trezor zamkne za {session.secondsToLock} s. Neuložené změny se ztratí.
			</p>
			<Button size="sm">Pokračovat v práci</Button>
		</div>
	{/if}
{/if}
