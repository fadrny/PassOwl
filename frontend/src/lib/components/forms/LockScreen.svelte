<script lang="ts">
	import PasskeyButton from './PasskeyButton.svelte';
	import SecondStep from './SecondStep.svelte';
	import AuthCard from '../layout/AuthCard.svelte';
	import Button from '../ui/Button.svelte';
	import ErrorMessage from '../ui/ErrorMessage.svelte';
	import PasswordInput from '../ui/PasswordInput.svelte';
	import { type PendingLogin, session } from '#lib/session.svelte.ts';
	import { errorMessage } from '#lib/utils/errors.ts';

	let password = $state('');
	let pending = $state.raw<PendingLogin | null>(null);
	let error = $state('');
	let loading = $state(false);
	const passkeyFirst = session.prefersPasskey;

	async function unlock() {
		if (loading) return;
		loading = true;
		error = '';
		try {
			pending = await session.login(session.username, password);
		} catch (err) {
			error = errorMessage(err, 'Trezor se nepodařilo odemknout');
		} finally {
			loading = false;
		}
	}

	/** Po zamčení stačí rovnou psát. Na telefonu by klávesnice zakryla půl obrazovky. */
	function focusPassword(form: HTMLFormElement) {
		if (!passkeyFirst && matchMedia('(pointer: fine)').matches) {
			form.querySelector<HTMLInputElement>('#unlock-password')?.focus();
		}
	}
</script>

<svelte:head>
	<title>Zamčeno - PassOwl</title>
</svelte:head>

{#snippet passkey()}
	<PasskeyButton primary={passkeyFirst} onUse={() => session.loginWithPasskey()} />
{/snippet}

<main class="flex flex-1 flex-col px-5 py-10">
	<AuthCard title="Trezor je zamčený" asleep={!loading}>
		{#if pending}
			<SecondStep {pending} onDone={() => {}} onCancel={() => (pending = null)} />
		{:else}
			{#if passkeyFirst}
				<div class="mb-5">{@render passkey()}</div>
			{/if}
			<form
				{@attach focusPassword}
				class="space-y-5"
				onsubmit={(event) => {
					event.preventDefault();
					unlock();
				}}
			>
				<p class="text-muted text-center">
					{passkeyFirst ? 'Nebo zadejte hlavní heslo' : 'Pokračujte hlavním heslem'} uživatele
					<strong class="text-ink">{session.username}</strong>.
				</p>
				<input type="hidden" name="username" autocomplete="username" value={session.username} />
				<PasswordInput
					id="unlock-password"
					label="Hlavní heslo"
					autocomplete="current-password"
					required
					bind:value={password}
				/>
				{#if error}
					<ErrorMessage message={error} />
				{/if}
				<Button
					type="submit"
					size="lg"
					full
					variant={passkeyFirst ? 'secondary' : 'primary'}
					{loading}
				>
					{loading ? 'Odemykání...' : 'Odemknout'}
				</Button>
			</form>
			{#if !passkeyFirst}
				<div class="mt-3">{@render passkey()}</div>
			{/if}
		{/if}
		{#snippet footer()}
			<div class="flex flex-wrap justify-center gap-x-6">
				<a href="/recovery" class="link inline-flex min-h-11 items-center">Zapomenuté heslo</a>
				<button type="button" class="link min-h-11" onclick={() => session.logout()}>
					Přihlásit jiného uživatele
				</button>
			</div>
		{/snippet}
	</AuthCard>
	<p class="text-muted mx-auto mt-6 max-w-md text-center text-sm">
		Klíče k trezoru jsou jen v paměti, proto se po nečinnosti nebo obnovení stránky zamkne.
	</p>
</main>
