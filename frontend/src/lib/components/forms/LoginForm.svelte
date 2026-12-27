<script lang="ts">
	import { goto } from '$app/navigation';
	import PasskeyButton from './PasskeyButton.svelte';
	import SecondStep from './SecondStep.svelte';
	import Callout from '#lib/components/ui/Callout.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import ErrorMessage from '#lib/components/ui/ErrorMessage.svelte';
	import Input from '#lib/components/ui/Input.svelte';
	import PasswordInput from '#lib/components/ui/PasswordInput.svelte';
	import { type PendingLogin, session } from '#lib/session.svelte.ts';
	import { errorMessage } from '#lib/utils/errors.ts';

	let { registered = false }: { registered?: boolean } = $props();

	let username = $state('');
	let password = $state('');
	let pending = $state.raw<PendingLogin | null>(null);
	let error = $state('');
	let loading = $state(false);

	async function handleSubmit() {
		if (loading) return;
		loading = true;
		error = '';
		try {
			pending = await session.login(username, password);
			if (pending) return;
			if (registered) {
				// Heslo je ještě po ruce, takže záchranný kód může vzniknout hned
				session.recoveryDraft = await session.prepareRecovery(password).catch(() => null);
				await goto('/dashboard/welcome');
			} else {
				await goto('/dashboard');
			}
		} catch (err) {
			error = errorMessage(err, 'Přihlášení se nezdařilo');
		} finally {
			loading = false;
		}
	}
</script>

{#if registered}
	<div class="mb-5">
		<Callout kind="ok" role="status">
			<p class="font-medium">Registrace byla úspěšná! Nyní se můžete přihlásit.</p>
		</Callout>
	</div>
{/if}

{#if pending}
	<SecondStep {pending} onDone={() => goto('/dashboard')} onCancel={() => (pending = null)} />
{:else}
	<form
		class="space-y-5"
		onsubmit={(e) => {
			e.preventDefault();
			handleSubmit();
		}}
	>
		<Input
			name="username"
			id="username"
			label="Uživatelské jméno"
			autocomplete="username"
			autocapitalize="off"
			required
			bind:value={username}
		/>

		<PasswordInput
			name="password"
			id="password"
			label="Hlavní heslo"
			autocomplete="current-password"
			required
			bind:value={password}
		/>

		{#if error}
			<ErrorMessage message={error} />
		{/if}

		<Button type="submit" size="lg" full {loading}>
			{loading ? 'Přihlašování...' : 'Přihlásit se'}
		</Button>
	</form>
	{#if !registered}
		<div class="mt-3">
			<PasskeyButton onUse={() => session.loginWithPasskey().then(() => goto('/dashboard'))} />
		</div>
	{/if}
{/if}
