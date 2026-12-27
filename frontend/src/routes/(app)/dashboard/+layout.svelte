<script lang="ts">
	import { type Snippet, tick, untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import LockScreen from '#lib/components/forms/LockScreen.svelte';
	import Navigation from '#lib/components/layout/Navigation.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import ErrorMessage from '#lib/components/ui/ErrorMessage.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import { confirmation } from '#lib/confirm.svelte.ts';
	import { session } from '#lib/session.svelte.ts';
	import { toasts } from '#lib/toast.svelte.ts';
	import { vault } from '#lib/vault.svelte.ts';

	let { children }: { children: Snippet } = $props();

	$effect(() => {
		if (session.status === 'anonymous') goto('/login', { replace: true });
		if (session.status === 'unlocked') untrack(() => vault.load());
		else {
			untrack(() => {
				toasts.clear();
				confirmation.answer(false);
			});
		}
	});

	const searchField = () => document.getElementById('vault-search') as HTMLInputElement | null;

	/** Ctrl+K nebo lomítko najde hledání odkudkoli. */
	async function handleKey(event: KeyboardEvent) {
		if (session.status !== 'unlocked' || document.querySelector('dialog[open]')) return;
		const typing = (event.target as HTMLElement).closest?.('input, textarea, select');
		const slash = event.key === '/' && !typing && !event.ctrlKey && !event.metaKey;
		const palette = event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey);
		if (!slash && !palette) return;
		event.preventDefault();
		if (!searchField()) {
			await goto('/dashboard/passwords');
			await tick();
		}
		searchField()?.focus();
		searchField()?.select();
	}
</script>

<svelte:window onkeydown={handleKey} />

{#if session.status === 'locked'}
	<LockScreen />
{:else if session.status === 'unlocked'}
	<Navigation />

	<main class="mx-auto w-full max-w-7xl flex-1 px-4 pt-6 pb-28 sm:px-6 md:pb-12 lg:px-8 lg:pt-8">
		{#if vault.error}
			<div class="mb-6 space-y-3">
				<ErrorMessage message={vault.error} />
				<Button variant="secondary" onclick={() => vault.load()}>Zkusit znovu</Button>
			</div>
		{/if}
		{#if vault.loaded}
			{@render children()}
		{:else if !vault.error}
			<Skeleton label="Dešifrování trezoru..." />
		{/if}
	</main>
{/if}
