<script lang="ts">
	import Button from '../ui/Button.svelte';
	import CopyButton from '../ui/CopyButton.svelte';
	import Pagination from '../ui/Pagination.svelte';
	import SecretCell from '../ui/SecretCell.svelte';
	import TitleLink from '../ui/TitleLink.svelte';
	import { getSafeColor } from '#lib/config/category-colors.ts';
	import { formatDate } from '#lib/utils/format.ts';
	import { type Credential, vault } from '#lib/vault.svelte.ts';

	interface Props {
		onEdit: (credential: Credential) => void;
		onShare: (credential: Credential) => void;
	}

	let { onEdit, onShare }: Props = $props();

	const PAGE_SIZE = 10;
	type SortKey = 'title' | 'createdAt';

	let search = $state('');
	let categoryId = $state('');
	let sort: { key: SortKey; descending: boolean } = $state({ key: 'createdAt', descending: true });
	let requestedPage = $state(1);

	const collator = new Intl.Collator('cs', { numeric: true, sensitivity: 'base' });
	const normalize = (text: string) =>
		text
			.normalize('NFD')
			.replace(/\p{Diacritic}/gu, '')
			.toLowerCase();

	const filtered = $derived.by(() => {
		const words = normalize(search).split(/\s+/).filter(Boolean);
		return vault.credentials
			.filter((item) => !categoryId || item.categoryIds.includes(categoryId))
			.filter((item) => {
				const text = normalize(`${item.title} ${item.username} ${item.url}`);
				return words.every((word) => text.includes(word));
			})
			.sort((a, b) => collator.compare(a[sort.key], b[sort.key]) * (sort.descending ? -1 : 1));
	});
	const totalPages = $derived(Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)));
	const page = $derived(Math.min(requestedPage, totalPages));
	const visible = $derived(filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE));

	function sortBy(key: SortKey) {
		sort = { key, descending: sort.key === key ? !sort.descending : false };
		requestedPage = 1;
	}

	const categoryOf = (item: Credential) =>
		vault.categories.find((category) => category.id === item.categoryIds[0]);

	function remove(item: Credential) {
		if (confirm('Záznam nelze dešifrovat. Opravdu ho chcete smazat?')) {
			vault.deleteCredential(item.id).catch(() => alert('Záznam se nepodařilo smazat'));
		}
	}

	const headerClass =
		'px-6 py-3 text-left text-xs font-medium tracking-wider text-gray-500 uppercase';
</script>

{#snippet sortHeader(key: SortKey, label: string)}
	<th
		scope="col"
		class={headerClass}
		aria-sort={sort.key !== key ? 'none' : sort.descending ? 'descending' : 'ascending'}
	>
		<button type="button" class="cursor-pointer uppercase" onclick={() => sortBy(key)}>
			{label}
			<span class="text-gray-400" aria-hidden="true">
				{sort.key !== key ? '↕' : sort.descending ? '↓' : '↑'}
			</span>
		</button>
	</th>
{/snippet}

<div class="overflow-hidden bg-white shadow sm:rounded-md">
	<div
		class="flex flex-col justify-between gap-3 border-b border-gray-200 bg-gray-50 px-6 py-4 sm:flex-row sm:items-center"
	>
		<h2 class="text-lg font-medium text-gray-900">Hesla ({filtered.length})</h2>
		<div class="flex flex-col gap-3 sm:flex-row">
			<input
				type="search"
				placeholder="Hledat..."
				aria-label="Hledat v heslech"
				class="rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-indigo-500 focus:ring-indigo-500 focus:outline-none"
				bind:value={search}
				oninput={() => (requestedPage = 1)}
			/>
			<select
				aria-label="Kategorie"
				class="w-48 rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-indigo-500 focus:ring-indigo-500 focus:outline-none"
				bind:value={categoryId}
				onchange={() => (requestedPage = 1)}
			>
				<option value="">Všechny kategorie</option>
				{#each vault.categories as category (category.id)}
					<option value={category.id}>{category.name}</option>
				{/each}
			</select>
		</div>
	</div>

	{#if visible.length === 0}
		<div class="py-12 text-center">
			<h3 class="text-sm font-medium text-gray-900">
				{search || categoryId ? 'Nic nenalezeno' : 'Žádná hesla'}
			</h3>
			<p class="mt-1 text-sm text-gray-500">
				{search || categoryId
					? 'Zkuste jiný výraz nebo kategorii.'
					: 'Začněte přidáním prvního hesla.'}
			</p>
		</div>
	{:else}
		<div class="overflow-x-auto">
			<table class="min-w-full divide-y divide-gray-200">
				<thead class="bg-gray-50">
					<tr>
						{@render sortHeader('title', 'Název')}
						<th scope="col" class={headerClass}>Uživatelské jméno</th>
						<th scope="col" class={headerClass}>Heslo</th>
						<th scope="col" class={headerClass}>Kategorie</th>
						{@render sortHeader('createdAt', 'Vytvořeno')}
						<th scope="col" class={headerClass}><span class="sr-only">Akce</span></th>
					</tr>
				</thead>
				<tbody class="divide-y divide-gray-200 bg-white">
					{#each visible as item (`${item.id}:${item.version}`)}
						{const category = $derived(categoryOf(item))}
						<tr class="hover:bg-gray-50">
							<td class="px-6 py-4 whitespace-nowrap">
								<TitleLink title={item.title} url={item.url} />
							</td>
							<td class="px-6 py-4 text-sm whitespace-nowrap text-gray-900">
								{#if item.username}
									<div class="flex items-center gap-2">
										<span class="font-mono">{item.username}</span>
										<CopyButton label="Kopírovat uživatelské jméno" value={item.username} />
									</div>
								{/if}
							</td>
							<td class="px-6 py-4 text-sm whitespace-nowrap text-gray-900">
								{#if !item.broken}
									<SecretCell reveal={() => vault.revealPassword(item)} />
								{/if}
							</td>
							<td class="px-6 py-4 text-sm whitespace-nowrap">
								{#if category}
									<span
										class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium text-white"
										style="background-color: {getSafeColor(category.color)}"
									>
										{category.name}
									</span>
								{:else}
									<span class="text-gray-400">Bez kategorie</span>
								{/if}
							</td>
							<td class="px-6 py-4 text-sm whitespace-nowrap text-gray-500">
								{formatDate(item.createdAt)}
							</td>
							<td class="px-6 py-4 text-right text-sm font-medium whitespace-nowrap">
								{#if item.broken}
									<Button variant="danger" size="sm" onclick={() => remove(item)}>Smazat</Button>
								{:else}
									<div class="flex items-center gap-2">
										<Button variant="secondary" size="sm" onclick={() => onEdit(item)}>
											Upravit
										</Button>
										<Button variant="secondary" size="sm" onclick={() => onShare(item)}>
											Sdílet
										</Button>
									</div>
								{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		<Pagination {page} {totalPages} onChange={(next) => (requestedPage = next)} />
	{/if}
</div>
