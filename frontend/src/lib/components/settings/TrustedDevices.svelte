<script lang="ts">
	import { onMount } from 'svelte';
	import SettingsCard from './SettingsCard.svelte';
	import Button from '../ui/Button.svelte';
	import ErrorMessage from '../ui/ErrorMessage.svelte';
	import Icon from '../ui/Icon.svelte';
	import { api } from '#lib/services/api-client.ts';
	import type { TrustedDevice } from '#lib/services/api.ts';
	import { toasts } from '#lib/toast.svelte.ts';
	import { errorMessage } from '#lib/utils/errors.ts';
	import { formatDate, formatDateTime } from '#lib/utils/format.ts';

	let devices = $state.raw<TrustedDevice[] | null>(null);
	let error = $state('');

	onMount(async () => {
		try {
			devices = (await api.users.listDevices()).data;
		} catch (err) {
			error = errorMessage(err, 'Zařízení se nepodařilo načíst');
		}
	});

	async function remove({ id }: TrustedDevice) {
		try {
			await api.users.removeDevice(id);
			devices = devices!.filter((device) => device.id !== id);
		} catch (err) {
			toasts.error(err, 'Zařízení se nepodařilo odebrat');
		}
	}
</script>

<SettingsCard
	title="Důvěryhodná zařízení"
	description="Tady stačí hlavní heslo, kód z telefonu se po ně nechce. Po odebrání se kód vyžádá při dalším odemčení."
>
	{#if error}
		<ErrorMessage message={error} />
	{:else if devices?.length === 0}
		<p class="text-muted">Zatím žádné. Přibude po přihlášení s kódem.</p>
	{:else if devices}
		<ul class="divide-line divide-y" aria-label="Důvěryhodná zařízení">
			{#each devices as device (device.id)}
				<li class="flex items-center gap-3 py-2">
					<Icon name="device" class="text-muted size-5" />
					<div class="min-w-0 flex-1">
						<p class="font-semibold">{device.name}</p>
						<p class="text-muted text-sm">
							Naposledy {formatDateTime(device.last_used_at)}, platí do {formatDate(
								device.expires_at
							)}
						</p>
					</div>
					<Button variant="secondary" size="sm" onclick={() => remove(device)}>Odebrat</Button>
				</li>
			{/each}
		</ul>
	{/if}
</SettingsCard>
