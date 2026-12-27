<script lang="ts">
	import { untrack } from 'svelte';
	import FormModal from './FormModal.svelte';
	import Input from '../ui/Input.svelte';
	import {
		CATEGORY_COLORS,
		DEFAULT_CATEGORY_COLOR,
		getSafeColor
	} from '#lib/config/category-colors.ts';
	import { askConfirm } from '#lib/confirm.svelte.ts';
	import { AppError } from '#lib/utils/errors.ts';
	import { type Category, vault } from '#lib/vault.svelte.ts';

	let { category, onClose }: { category?: Category; onClose: () => void } = $props();

	let form = $state(
		untrack(() => ({
			name: category?.name ?? '',
			color: getSafeColor(category?.color ?? DEFAULT_CATEGORY_COLOR)
		}))
	);

	async function save() {
		if (!form.name.trim()) throw new AppError('Název kategorie je povinný');
		if (!category) return vault.addCategory(form);
		const current = vault.categories.find((item) => item.id === category.id);
		if (!current) throw new AppError('Kategorie byla mezitím smazána');
		return vault.updateCategory(current, form);
	}

	async function remove() {
		const agreed = await askConfirm({
			title: 'Smazat kategorii?',
			text: `Hesla v kategorii „${category?.name}“ zůstanou, jen budou bez kategorie.`,
			action: 'Smazat',
			danger: true
		});
		if (agreed && category) await vault.deleteCategory(category.id);
		return agreed;
	}
</script>

<FormModal
	title={category ? 'Upravit kategorii' : 'Přidat kategorii'}
	submitText={category ? 'Uložit změny' : 'Vytvořit kategorii'}
	value={form}
	{onClose}
	onSubmit={save}
	onDelete={category && remove}
>
	<Input
		id="category-name"
		label="Název kategorie *"
		placeholder="např. Sociální sítě, Práce..."
		required
		maxlength={100}
		bind:value={form.name}
	/>
	<fieldset>
		<legend class="mb-2 block text-sm font-semibold">Barva kategorie</legend>
		<div class="grid grid-cols-3 gap-2 sm:grid-cols-5">
			{#each CATEGORY_COLORS as color (color.value)}
				<button
					type="button"
					class="flex min-h-11 flex-col items-center rounded-lg p-2 ring-inset {form.color ===
					color.value
						? 'bg-accent-soft ring-accent-ink ring-2'
						: 'ring-line hover:bg-sunken ring-1'}"
					aria-pressed={form.color === color.value}
					onclick={() => (form.color = color.value)}
				>
					<span class="mb-1 h-6 w-6 rounded-full" style="background-color: {color.value}"></span>
					<span class="text-center text-xs">{color.name}</span>
				</button>
			{/each}
		</div>
	</fieldset>
</FormModal>
