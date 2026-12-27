<script lang="ts">
	import PageHeader from '#lib/components/layout/PageHeader.svelte';
	import NoteModal from '#lib/components/modals/NoteModal.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import NoteCard from '#lib/components/ui/NoteCard.svelte';
	import { type Note, vault } from '#lib/vault.svelte.ts';

	const PAGE_SIZE = 24;

	let editing: Note | 'new' | null = $state.raw(null);
	let limit = $state(PAGE_SIZE);

	const notes = $derived(vault.notes.toReversed());
</script>

<svelte:head>
	<title>Poznámky - PassOwl</title>
</svelte:head>

<div class="space-y-6">
	<PageHeader
		title="Poznámky"
		description="Tady jsou Vaše poznámky v bezpečí."
		buttonText="Přidat poznámku"
		onButtonClick={() => (editing = 'new')}
	/>

	{#if notes.length === 0}
		<div class="py-12 text-center">
			<h2 class="text-sm font-medium text-gray-900">Žádné poznámky</h2>
			<p class="mt-1 text-sm text-gray-500">Začněte přidáním první poznámky.</p>
		</div>
	{:else}
		<div class="columns-1 gap-4 md:columns-2 lg:columns-3 xl:columns-4">
			{#each notes.slice(0, limit) as note (note.id)}
				<NoteCard {note} onEdit={(item) => (editing = item)} />
			{/each}
		</div>
		{#if notes.length > limit}
			<div class="text-center">
				<Button variant="secondary" onclick={() => (limit += PAGE_SIZE)}>Zobrazit další</Button>
			</div>
		{/if}
	{/if}
</div>

{#if editing}
	<NoteModal note={editing === 'new' ? undefined : editing} onClose={() => (editing = null)} />
{/if}
