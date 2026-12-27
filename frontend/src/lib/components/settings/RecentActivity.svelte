<script lang="ts">
	import { onMount } from 'svelte';
	import SettingsCard from './SettingsCard.svelte';
	import Button from '../ui/Button.svelte';
	import ErrorMessage from '../ui/ErrorMessage.svelte';
	import { TONE_CLASSES, describeAction } from '#lib/config/audit-actions.ts';
	import { api } from '#lib/services/api-client.ts';
	import type { Activity } from '#lib/services/api.ts';
	import { errorMessage } from '#lib/utils/errors.ts';
	import { formatDateTime } from '#lib/utils/format.ts';

	const SHORT = 8;

	let entries = $state.raw<Activity[]>([]);
	let all = $state(false);
	let error = $state('');

	onMount(async () => {
		try {
			entries = (await api.users.listActivity()).data;
		} catch (err) {
			error = errorMessage(err, 'Aktivitu se nepodařilo načíst');
		}
	});
</script>

<SettingsCard
	title="Poslední aktivita"
	description="Přihlášení a změny zabezpečení. Když něco nepoznáváte, změňte hlavní heslo."
>
	{#if error}
		<ErrorMessage message={error} />
	{:else}
		<ul class="divide-line divide-y" aria-label="Poslední aktivita">
			{#each all ? entries : entries.slice(0, SHORT) as entry (entry.id)}
				{const { label, tone } = $derived(describeAction(entry.action))}
				<li class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2">
					<span class="rounded-md px-2 py-0.5 text-sm font-semibold {TONE_CLASSES[tone]}">
						{label}
					</span>
					<span class="text-muted text-sm">{formatDateTime(entry.created_at)}</span>
				</li>
			{/each}
		</ul>
		{#if !all && entries.length > SHORT}
			<div class="mt-3">
				<Button variant="secondary" size="sm" onclick={() => (all = true)}>Zobrazit vše</Button>
			</div>
		{/if}
	{/if}
</SettingsCard>
