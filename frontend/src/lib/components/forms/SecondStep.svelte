<script lang="ts">
	import { goto } from '$app/navigation';
	import PasskeyButton from './PasskeyButton.svelte';
	import Button from '../ui/Button.svelte';
	import Callout from '../ui/Callout.svelte';
	import ErrorMessage from '../ui/ErrorMessage.svelte';
	import Input from '../ui/Input.svelte';
	import { type PendingLogin, session } from '#lib/session.svelte.ts';
	import { toasts } from '#lib/toast.svelte.ts';
	import { errorMessage } from '#lib/utils/errors.ts';

	interface Props {
		pending: PendingLogin;
		onDone: () => void | Promise<unknown>;
		onCancel: () => void;
	}

	let { pending, onDone, onCancel }: Props = $props();

	let code = $state('');
	let remember = $state(false);
	let lostPhone = $state(false);
	let error = $state('');
	let loading = $state(false);

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (loading) return;
		loading = true;
		error = '';
		try {
			if (lostPhone) {
				await session.loginWithRecoveryCode(pending, code);
				toasts.show('Ověření druhým krokem je vypnuté. Vytvořte si nový záchranný kód.');
				await goto('/dashboard/settings/security');
				return;
			} else {
				await session.loginWithCode(pending, code, remember);
			}
			await onDone();
		} catch (err) {
			error = errorMessage(err, 'Přihlášení se nezdařilo');
		} finally {
			loading = false;
		}
	}

	const focus = (form: HTMLFormElement) => form.querySelector('input')?.focus();
</script>

{#key lostPhone}
	<form {@attach focus} class="space-y-5" onsubmit={submit}>
		{#if lostPhone}
			<Input
				id="recovery-code"
				label="Záchranný kód"
				hint="11 skupin po 4 znacích. Na velikosti písmen ani pomlčkách nezáleží."
				class="font-mono"
				autocomplete="off"
				autocapitalize="characters"
				spellcheck="false"
				required
				bind:value={code}
			/>
			<Callout kind="warning">
				<p>
					Záchranný kód tím použijete a přestane platit. Druhý krok se vypne, po přihlášení ho
					můžete nastavit na novém telefonu.
				</p>
			</Callout>
		{:else}
			<Input
				id="second-step-code"
				label="Kód z ověřovací aplikace"
				class="text-center font-mono text-2xl! tracking-[0.3em]"
				inputmode="numeric"
				autocomplete="one-time-code"
				placeholder="000000"
				maxlength={7}
				required
				bind:value={code}
			/>
			<label class="flex items-center gap-3">
				<input type="checkbox" class="check" bind:checked={remember} />
				Na tomto zařízení se 30 dní neptat
			</label>
		{/if}
		{#if error}
			<ErrorMessage message={error} />
		{/if}
		<Button type="submit" size="lg" full {loading}>
			{lostPhone ? 'Přihlásit se záchranným kódem' : 'Potvrdit'}
		</Button>
		{#if pending.hasPasskey && !lostPhone}
			<PasskeyButton onUse={() => session.confirmWithPasskey(pending, remember).then(onDone)} />
		{/if}
		<div class="flex flex-wrap justify-between gap-x-4">
			<button type="button" class="link min-h-11" onclick={onCancel}>Zpět</button>
			<button
				type="button"
				class="link min-h-11"
				onclick={() => {
					lostPhone = !lostPhone;
					code = error = '';
				}}
			>
				{lostPhone ? 'Mám kód z aplikace' : 'Nemám telefon'}
			</button>
		</div>
	</form>
{/key}
