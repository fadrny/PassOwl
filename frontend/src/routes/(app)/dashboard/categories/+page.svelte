<script lang="ts">
	import PageHeader from '#lib/components/layout/PageHeader.svelte';
	import CategoryModal from '#lib/components/modals/CategoryModal.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import Icon from '#lib/components/ui/Icon.svelte';
	import { getSafeColor } from '#lib/config/category-colors.ts';
	import { plural } from '#lib/utils/format.ts';
	import { type Category, vault } from '#lib/vault.svelte.ts';

	const collator = new Intl.Collator('cs', { numeric: true, sensitivity: 'base' });

	let editing: Category | 'new' | null = $state.raw(null);

	const categories = $derived(
		vault.categories
			.map((category) => ({
				category,
				count: vault.credentials.filter((item) => item.categoryIds.includes(category.id)).length
			}))
			.sort((a, b) => collator.compare(a.category.name, b.category.name))
	);
</script>

<svelte:head>
	<title>Kategorie - PassOwl</title>
</svelte:head>

<PageHeader
	title="Kategorie"
	description="Podle kategorií se dá seznam hesel filtrovat."
	buttonText="Přidat kategorii"
	onButtonClick={() => (editing = 'new')}
/>

<div class="card mt-5 overflow-hidden">
	{#if categories.length === 0}
		<EmptyState
			title="Zatím tu nejsou žádné kategorie"
			text="Třeba Práce, Rodina nebo Nákupy. Heslo do kategorie zařadíte při úpravě."
		>
			<Button icon="plus" onclick={() => (editing = 'new')}>Přidat první kategorii</Button>
		</EmptyState>
	{:else}
		<ul class="divide-line divide-y" aria-label="Kategorie">
			{#each categories as { category, count } (category.id)}
				<li>
					<button
						type="button"
						class="hover:bg-sunken flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left"
						onclick={() => (editing = category)}
					>
						<span
							class="size-4 shrink-0 rounded-full"
							style="background-color: {getSafeColor(category.color)}"
						></span>
						<span class="min-w-0 flex-1 truncate font-semibold">{category.name}</span>
						<span class="text-muted text-sm">
							{count}
							{plural(count, 'heslo', 'hesla', 'hesel')}
						</span>
						<Icon name="edit" class="text-muted size-4" />
						<span class="sr-only">Upravit kategorii</span>
					</button>
				</li>
			{/each}
		</ul>
	{/if}
</div>

{#if editing}
	<CategoryModal
		category={editing === 'new' ? undefined : editing}
		onClose={() => (editing = null)}
	/>
{/if}
