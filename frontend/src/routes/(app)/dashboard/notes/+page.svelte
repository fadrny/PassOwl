<script lang="ts">
	import PageHeader from '#lib/components/layout/PageHeader.svelte';
	import NoteModal from '#lib/components/modals/NoteModal.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import NoteCard from '#lib/components/ui/NoteCard.svelte';
	import SearchField from '#lib/components/ui/SearchField.svelte';
	import { normalize } from '#lib/entries.ts';
	import { type Note, vault } from '#lib/vault.svelte.ts';

	const PAGE_SIZE = 24;

	let editing: Note | 'new' | null = $state.raw(null);
	let limit = $state(PAGE_SIZE);
	let search = $state('');

	const notes = $derived.by(() => {
		const words = normalize(search).split(/\s+/).filter(Boolean);
		return vault.notes
			.filter((note) => {
				if (!words.length) return true;
				const text = normalize(`${note.title} ${note.content}`);
				return words.every((word) => text.includes(word));
			})
			.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
	});
</script>

<svelte:head>
	<title>Poznámky - PassOwl</title>
</svelte:head>

<PageHeader title="Poznámky" buttonText="Přidat poznámku" onButtonClick={() => (editing = 'new')} />

{#if vault.notes.length === 0}
	<div class="card mt-5">
		<EmptyState
			art={['tablet', 'scroll']}
			title="Zatím tu nejsou žádné poznámky"
			text="Hodí se na čísla dokladů, kódy k zámkům nebo licenční klíče. Šifrují se stejně jako hesla."
		>
			<Button icon="plus" onclick={() => (editing = 'new')}>Přidat první poznámku</Button>
		</EmptyState>
	</div>
{:else}
	<div class="my-5 flex">
		<SearchField label="Hledat v poznámkách" bind:value={search} />
	</div>
	{#if notes.length === 0}
		<div class="card">
			<EmptyState art={['lamp', 'astrolabe']} title="Nic nenalezeno" text="Zkuste jiný výraz." />
		</div>
	{:else}
		<ul class="columns-1 gap-4 sm:columns-2 lg:columns-3" aria-label="Poznámky">
			{#each notes.slice(0, limit) as note (note.id)}
				<NoteCard {note} onEdit={(item) => (editing = item)} />
			{/each}
		</ul>
		{#if notes.length > limit}
			<div class="text-center">
				<Button variant="secondary" onclick={() => (limit += PAGE_SIZE)}>Zobrazit další</Button>
			</div>
		{/if}
	{/if}
{/if}

{#if editing}
	<NoteModal note={editing === 'new' ? undefined : editing} onClose={() => (editing = null)} />
{/if}
