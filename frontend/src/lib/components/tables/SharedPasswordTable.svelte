<script lang="ts">
	import Button from '../ui/Button.svelte';
	import CopyButton from '../ui/CopyButton.svelte';
	import Pagination from '../ui/Pagination.svelte';
	import SecretCell from '../ui/SecretCell.svelte';
	import TitleLink from '../ui/TitleLink.svelte';
	import { errorMessage } from '#lib/utils/errors.ts';
	import { formatDate } from '#lib/utils/format.ts';
	import { type ReceivedShare, vault } from '#lib/vault.svelte.ts';

	const PAGE_SIZE = 10;
	const PROBLEMS = {
		'changed-key': 'Odesílatel má jiný klíč než dříve. Obsah skrýváme, dokud ho neověříte.',
		invalid: 'Podpis nesouhlasí. Heslo někdo změnil, nebo je poškozené.'
	};

	let requestedPage = $state(1);

	const totalPages = $derived(Math.max(1, Math.ceil(vault.received.length / PAGE_SIZE)));
	const page = $derived(Math.min(requestedPage, totalPages));
	const visible = $derived(vault.received.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE));

	async function remove(share: ReceivedShare) {
		if (!confirm(`Odebrat heslo „${share.title}“ od uživatele ${share.sender} ze seznamu?`)) return;
		try {
			await vault.removeShare(share.id);
		} catch (error) {
			alert(errorMessage(error, 'Sdílené heslo se nepodařilo odebrat'));
		}
	}

	const headerClass =
		'px-6 py-3 text-left text-xs font-medium tracking-wider text-gray-500 uppercase';
</script>

<div class="overflow-hidden bg-white shadow sm:rounded-md">
	<div class="border-b border-gray-200 bg-gray-50 px-6 py-4">
		<h2 class="text-lg font-medium text-gray-900">Sdílená hesla ({vault.received.length})</h2>
	</div>

	{#if visible.length === 0}
		<div class="py-12 text-center">
			<h3 class="text-sm font-medium text-gray-900">Žádná sdílená hesla</h3>
			<p class="mt-1 text-sm text-gray-500">Zatím s vámi nikdo nesdílel žádná hesla.</p>
		</div>
	{:else}
		<div class="overflow-x-auto">
			<table class="min-w-full divide-y divide-gray-200">
				<thead class="bg-gray-50">
					<tr>
						<th scope="col" class={headerClass}>Název</th>
						<th scope="col" class={headerClass}>Uživatelské jméno</th>
						<th scope="col" class={headerClass}>Heslo</th>
						<th scope="col" class={headerClass}>Vlastník</th>
						<th scope="col" class={headerClass}>Aktualizováno</th>
						<th scope="col" class={headerClass}><span class="sr-only">Akce</span></th>
					</tr>
				</thead>
				<tbody class="divide-y divide-gray-200 bg-white">
					{#each visible as share (`${share.id}:${share.updatedAt}`)}
						<tr class="hover:bg-gray-50">
							{#if share.problem}
								<td class="px-6 py-4 text-sm text-red-700" colspan="3">
									{PROBLEMS[share.problem]}
									{#if share.problem === 'changed-key'}
										<a href="/dashboard/contacts" class="font-medium underline">Ověřit kontakt</a>
									{/if}
								</td>
							{:else}
								<td class="px-6 py-4 whitespace-nowrap">
									<TitleLink title={share.title} url={share.url} />
								</td>
								<td class="px-6 py-4 text-sm whitespace-nowrap text-gray-900">
									{#if share.username}
										<div class="flex items-center gap-2">
											<span class="font-mono">{share.username}</span>
											<CopyButton label="Kopírovat uživatelské jméno" value={share.username} />
										</div>
									{/if}
								</td>
								<td class="px-6 py-4 text-sm whitespace-nowrap text-gray-900">
									<SecretCell reveal={() => vault.revealShared(share)} />
								</td>
							{/if}
							<td class="px-6 py-4 text-sm font-medium whitespace-nowrap text-gray-900">
								{share.sender}
							</td>
							<td class="px-6 py-4 text-sm whitespace-nowrap text-gray-500">
								{formatDate(share.updatedAt)}
							</td>
							<td class="px-6 py-4 text-right">
								<Button variant="secondary" size="sm" onclick={() => remove(share)}>Odebrat</Button>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		<Pagination {page} {totalPages} onChange={(next) => (requestedPage = next)} />
	{/if}
</div>
