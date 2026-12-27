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

<fieldset {disabled}>
	<legend class="mb-1.5 block text-sm font-semibold">Kategorie</legend>

	{#if vault.categories.length === 0}
		<p class="text-muted text-sm">
			Žádné kategorie nejsou k dispozici.
			<a href="/dashboard/categories" class="link"> Vytvořte první kategorii </a>
		</p>
	{:else}
		<div class="flex flex-wrap gap-2">
			{#each vault.categories as category (category.id)}
				{const selected = $derived(selectedIds.includes(category.id))}
				<button
					type="button"
					class="inline-flex min-h-9 max-w-full items-center gap-2 rounded-full px-3.5 text-sm font-semibold ring-inset disabled:opacity-50 pointer-coarse:min-h-11 {selected
						? 'bg-accent-soft text-accent-ink ring-accent-ink ring-2'
						: 'ring-line hover:bg-sunken ring-1'}"
					aria-pressed={selected}
					onclick={() => toggle(category.id)}
				>
					<span
						class="size-3 shrink-0 rounded-full"
						style="background-color: {getSafeColor(category.color)}"
					></span>
					<span class="truncate">{category.name}</span>
				</button>
			{/each}
		</div>
	{/if}
</fieldset>
