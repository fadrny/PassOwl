<script lang="ts">
	import { type Snippet, onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { session } from '#lib/session.svelte.ts';

	let { children }: { children: Snippet } = $props();

	onMount(() => {
		// Kdo zapomněl heslo, má trezor zamčený a musí se dostat k obnově
		const recovering = session.status === 'locked' && page.url.pathname === '/recovery';
		if (session.status !== 'anonymous' && !recovering) goto('/dashboard', { replace: true });
	});
</script>

<main class="flex flex-1 flex-col overflow-x-clip">
	{@render children()}
</main>
