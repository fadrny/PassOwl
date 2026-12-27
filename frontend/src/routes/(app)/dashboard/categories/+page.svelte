<script lang="ts">
	import PageHeader from '#lib/components/layout/PageHeader.svelte';
	import CategoryModal from '#lib/components/modals/CategoryModal.svelte';
	import CategoriesTable from '#lib/components/tables/CategoriesTable.svelte';
	import type { Category } from '#lib/vault.svelte.ts';

	let editing: Category | 'new' | null = $state.raw(null);
</script>

<svelte:head>
	<title>Kategorie - PassOwl</title>
</svelte:head>

<div class="space-y-6">
	<PageHeader
		title="Kategorie"
		description="Organizujte svá hesla do kategorií"
		buttonText="Přidat kategorii"
		onButtonClick={() => (editing = 'new')}
	/>
	<CategoriesTable onEdit={(category) => (editing = category)} />
</div>

{#if editing}
	<CategoryModal
		category={editing === 'new' ? undefined : editing}
		onClose={() => (editing = null)}
	/>
{/if}
