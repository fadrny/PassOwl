<script lang="ts">
	import { onMount } from 'svelte';
	import Button from '../ui/Button.svelte';
	import Callout from '../ui/Callout.svelte';
	import ErrorMessage from '../ui/ErrorMessage.svelte';
	import Icon from '../ui/Icon.svelte';
	import Input from '../ui/Input.svelte';
	import PasswordInput from '../ui/PasswordInput.svelte';
	import SettingsCard from './SettingsCard.svelte';
	import { askConfirm } from '#lib/confirm.svelte.ts';
	import { passkeysSupported } from '#lib/passkey.ts';
	import { api } from '#lib/services/api-client.ts';
	import type { Passkey } from '#lib/services/api.ts';
	import { type PasskeyDraft, session } from '#lib/session.svelte.ts';
	import { toasts } from '#lib/toast.svelte.ts';
	import { deviceName } from '#lib/utils/device-name.ts';
	import { errorMessage } from '#lib/utils/errors.ts';
	import { formatDate, formatDateTime } from '#lib/utils/format.ts';

	let passkeys = $state.raw<Passkey[]>([]);
	let draft = $state.raw<PasskeyDraft | null>(null);
	let adding = $state(false);
	let password = $state('');
	let name = $state('');
	let error = $state('');
	let busy = $state(false);

	const supported = passkeysSupported();

	onMount(async () => {
		try {
			passkeys = (await api.users.listPasskeys()).data;
		} catch (err) {
			error = errorMessage(err, 'Přístupové klíče se nepodařilo načíst');
		}
	});

	function close() {
		adding = false;
		draft = null;
		password = error = '';
	}

	function cancel() {
		if (draft) toasts.show('Klíč jsme neuložili. V zařízení zůstal, můžete ho tam smazat.');
		close();
	}

	async function add(event: SubmitEvent) {
		event.preventDefault();
		if (busy) return;
		busy = true;
		error = '';
		try {
			draft ??= await session.createPasskey(password);
			password = '';
			// Teprve skutečné použití ukáže, jestli klíč trezor opravdu otevře
			const opensVault = await draft.test();
			if (!opensVault) {
				const keep = await askConfirm({
					title: 'Tento klíč trezor neotevře',
					text: 'Zařízení nebo prohlížeč neumí vytvořit potřebné tajemství. Klíč může nahradit jen kód z telefonu při přihlášení s ověřením druhým krokem, hlavní heslo budete zadávat dál.',
					action: 'Uložit jako druhý krok'
				});
				if (!keep) return cancel();
			}
			const saved = await draft.save(name);
			passkeys = [...passkeys, saved];
			toasts.show(
				saved.opens_vault ? 'Přístupový klíč otevírá trezor' : 'Klíč je uložený jako druhý krok'
			);
			close();
		} catch (err) {
			error = errorMessage(err, 'Přístupový klíč se nepodařilo přidat');
		} finally {
			busy = false;
		}
	}

	async function remove({ id, name }: Passkey) {
		const agreed = await askConfirm({
			title: 'Odebrat přístupový klíč?',
			text: `„${name}“ už trezor neotevře. Ze samotného zařízení ho smažte v jeho nastavení.`,
			action: 'Odebrat',
			danger: true
		});
		if (!agreed) return;
		try {
			await api.users.removePasskey(id);
			passkeys = passkeys.filter((passkey) => passkey.id !== id);
			session.countPasskeys(passkeys.length);
		} catch (err) {
			toasts.error(err, 'Klíč se nepodařilo odebrat');
		}
	}
</script>

<SettingsCard
	title="Odemykání otiskem, obličejem nebo PINem"
	description="Přístupový klíč zůstává ve vašem zařízení a nahradí hlavní heslo při každém odemčení. Heslo ale nezapomeňte, je potřeba ke změnám zabezpečení."
>
	{#if passkeys.length}
		<ul class="divide-line mb-4 divide-y" aria-label="Přístupové klíče">
			{#each passkeys as passkey (passkey.id)}
				<li class="flex items-center gap-3 py-2">
					<Icon name="fingerprint" class="text-muted size-5" />
					<div class="min-w-0 flex-1">
						<p class="font-semibold wrap-break-word">{passkey.name}</p>
						<p class="text-muted text-sm">
							{passkey.opens_vault ? 'Otevírá trezor' : 'Jen druhý krok'},
							{passkey.last_used_at
								? `naposledy ${formatDateTime(passkey.last_used_at)}`
								: `přidaný ${formatDate(passkey.created_at)}`}
						</p>
					</div>
					<Button variant="secondary" size="sm" onclick={() => remove(passkey)}>Odebrat</Button>
				</li>
			{/each}
		</ul>
	{/if}

	{#if !supported}
		<Callout><p>Tento prohlížeč přístupové klíče nepodporuje.</p></Callout>
	{:else if adding}
		<form class="space-y-5" onsubmit={add}>
			{#if draft}
				<Callout>
					<p>
						Klíč je vytvořený. Ještě ho jednou použijte, ať víme jistě, že trezor opravdu otevře.
					</p>
				</Callout>
			{:else}
				<p class="text-muted text-sm">
					Zařízení se zeptá dvakrát. Podruhé zkoušíme, jestli klíč trezor opravdu otevře.
				</p>
				<Input id="passkey-name" label="Název" maxlength={100} required bind:value={name} />
				<PasswordInput
					id="passkey-password"
					label="Hlavní heslo"
					autocomplete="current-password"
					required
					bind:value={password}
				/>
			{/if}
			{#if error}
				<ErrorMessage message={error} />
			{/if}
			<div class="flex flex-wrap gap-2">
				<Button type="submit" loading={busy}>{draft ? 'Vyzkoušet a uložit' : 'Pokračovat'}</Button>
				<Button variant="secondary" disabled={busy} onclick={cancel}>Zrušit</Button>
			</div>
		</form>
	{:else}
		{#if error}
			<div class="mb-4"><ErrorMessage message={error} /></div>
		{/if}
		<Button
			icon="plus"
			onclick={() => {
				name = deviceName(navigator.userAgent);
				error = '';
				adding = true;
			}}
		>
			Přidat přístupový klíč
		</Button>
	{/if}
</SettingsCard>
