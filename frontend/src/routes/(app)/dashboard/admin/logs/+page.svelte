<script lang="ts">
	import { onMount } from 'svelte';
	import PageHeader from '#lib/components/layout/PageHeader.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import ErrorMessage from '#lib/components/ui/ErrorMessage.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import { TONE_CLASSES, describeAction } from '#lib/config/audit-actions.ts';
	import type { AuditLog } from '#lib/services/api.ts';
	import { api } from '#lib/services/api-client.ts';
	import { errorMessage } from '#lib/utils/errors.ts';
	import { formatDateTime } from '#lib/utils/format.ts';

	const PAGE_SIZE = 50;

	let logs: AuditLog[] = $state.raw([]);
	let loading = $state(false);
	let error = $state('');
	let hasMore = $state(true);

	async function loadMore() {
		if (loading) return;
		loading = true;
		error = '';
		try {
			const { data } = await api.admin.listAuditLogs({
				limit: PAGE_SIZE,
				before_id: logs.at(-1)?.id
			});
			logs = [...logs, ...data];
			hasMore = data.length === PAGE_SIZE;
		} catch (err) {
			error = errorMessage(err, 'Nepodařilo se načíst záznam událostí');
		} finally {
			loading = false;
		}
	}

	onMount(loadMore);
</script>

<svelte:head>
	<title>Záznam událostí - PassOwl</title>
</svelte:head>

<PageHeader
	title="Záznam událostí"
	description="Kdo se kdy přihlásil a co změnil. Obsah trezorů tu není, server ho nezná."
/>

<div class="mt-5 space-y-4">
	{#if logs.length > 0}
		<ul class="card divide-line divide-y" aria-label="Události">
			{#each logs as log (log.id)}
				{const action = $derived(describeAction(log.action))}
				<li class="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 sm:px-5">
					<span
						class="rounded-full px-2.5 py-0.5 text-sm font-semibold {TONE_CLASSES[action.tone]}"
					>
						{action.label}
					</span>
					<span class="font-semibold">
						{log.username ?? (log.user_id ? `Uživatel ${log.user_id}` : 'Neznámý uživatel')}
					</span>
					<time class="text-muted text-sm sm:ml-auto" datetime={log.created_at}>
						{formatDateTime(log.created_at)}
					</time>
				</li>
			{/each}
		</ul>
	{:else if loading}
		<Skeleton label="Načítání záznamu událostí..." />
	{/if}

	{#if error}
		<ErrorMessage message={error} />
	{/if}
	{#if error || (hasMore && logs.length > 0)}
		<div class="text-center">
			<Button variant="secondary" {loading} onclick={loadMore}>
				{error ? 'Zkusit znovu' : 'Načíst starší události'}
			</Button>
		</div>
	{:else if logs.length > 0}
		<p class="text-muted text-center text-sm">Starší události v záznamu nejsou.</p>
	{/if}
</div>
