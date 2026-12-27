<script lang="ts">
	import { type Snippet, onMount } from 'svelte';
	import { onNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import ConfirmDialog from '#lib/components/modals/ConfirmDialog.svelte';
	import Toaster from '#lib/components/ui/Toaster.svelte';
	import { visit } from '#lib/gallery.ts';
	import { preferences } from '#lib/preferences.svelte.ts';
	import { backend } from '#lib/backend.svelte.ts';
	import '../app.css';

	let { children }: { children: Snippet } = $props();

	// Server po nečinnosti usíná. Budí se hned, než člověk stihne vyplnit heslo.
	onMount(() => {
		visit.arriving = false;
		backend.ready().catch(() => {});
	});

	// Obrazovka se rozpustí v rastru jako na prvních počítačích s okny. V trezoru ne, tam by zdržovala.
	onNavigate(({ from, to, complete }) => {
		const inside = [from, to].every((side) => side?.url.pathname.startsWith('/dashboard'));
		if (
			inside ||
			from?.url.pathname === to?.url.pathname ||
			!document.startViewTransition ||
			!preferences.moving
		) {
			return;
		}
		return new Promise((done) => {
			document.startViewTransition(() => {
				done();
				return complete;
			});
		});
	});

	// Na telefonu je dole v aplikaci hlavní nabídka
	const inApp = $derived(page.url.pathname.startsWith('/dashboard'));
</script>

<div class="flex min-h-dvh flex-col">
	<div class="flex flex-1 flex-col">
		{@render children()}
	</div>

	<footer
		class="border-ink bg-surface text-muted mt-auto border-t-2 text-sm {inApp
			? 'max-md:hidden'
			: ''}"
	>
		<div
			class="mx-auto flex max-w-7xl flex-col items-center justify-between gap-1 px-4 py-4 text-center sm:flex-row sm:px-6 lg:px-8"
		>
			<span><strong>PassOwl</strong> - Studentský projekt pro předmět KPTW2 a KDBS2</span>
			<span>Autor: <strong>Marek Fadrný</strong></span>
		</div>
	</footer>
</div>

<ConfirmDialog />
<Toaster />
