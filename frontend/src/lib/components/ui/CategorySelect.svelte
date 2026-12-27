<script lang="ts">
	import { getSafeColor } from '#lib/config/category-colors.ts';
	import { vault } from '#lib/vault.svelte.ts';

	interface Props {
		selectedIds: string[];
		disabled?: boolean;
	}

	let { selectedIds = $bindable(), disabled = false }: Props = $props();

	const toggle = (id: string) => (selectedIds = selectedIds.includes(id) ? [] : [id]);
</script>

<fieldset class="space-y-2" {disabled}>
	<legend class="block text-sm font-medium text-gray-900">Kategorie</legend>

	{#if vault.categories.length === 0}
		<div class="text-sm text-gray-500">
			Žádné kategorie nejsou k dispozici.
			<a href="/dashboard/categories" class="text-indigo-600 hover:text-indigo-500">
				Vytvořte první kategorii
			</a>
		</div>
	{:else}
		<div class="grid max-h-32 grid-cols-2 gap-2 overflow-y-auto">
			{#each vault.categories as category (category.id)}
				{const selected = $derived(selectedIds.includes(category.id))}
				<button
					type="button"
					class="flex cursor-pointer items-center space-x-2 rounded-md border p-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50 {selected
						? 'border-indigo-500 bg-indigo-50 text-indigo-700'
						: 'border-gray-300 text-gray-700 hover:bg-gray-50'}"
					aria-pressed={selected}
					onclick={() => toggle(category.id)}
				>
					<span
						class="h-3 w-3 flex-shrink-0 rounded-full"
						style="background-color: {getSafeColor(category.color)}"
					></span>
					<span class="truncate text-sm">{category.name}</span>
				</button>
			{/each}
		</div>
	{/if}
</fieldset>
