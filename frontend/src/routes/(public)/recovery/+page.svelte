<script lang="ts">
	import { goto } from '$app/navigation';
	import NewPasswordFields from '#lib/components/forms/NewPasswordFields.svelte';
	import RecoverySheet from '#lib/components/forms/RecoverySheet.svelte';
	import AuthCard from '#lib/components/layout/AuthCard.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Callout from '#lib/components/ui/Callout.svelte';
	import ErrorMessage from '#lib/components/ui/ErrorMessage.svelte';
	import Input from '#lib/components/ui/Input.svelte';
	import { newRecoveryCode } from '#lib/crypto/recovery.ts';
	import { type OpenedRecovery, session } from '#lib/session.svelte.ts';
	import { toasts } from '#lib/toast.svelte.ts';
	import { errorMessage } from '#lib/utils/errors.ts';

	let username = $state(session.username);
	let code = $state('');
	let opened = $state.raw<OpenedRecovery | null>(null);
	let password = $state('');
	let newCode = $state('');
	let fields: NewPasswordFields | undefined = $state();
	let error = $state('');
	let loading = $state(false);

	const title = $derived(
		newCode ? 'Nový záchranný kód' : opened ? 'Nové hlavní heslo' : 'Zapomenuté hlavní heslo'
	);

	async function run(action: () => Promise<void>) {
		if (loading) return;
		loading = true;
		error = '';
		try {
			await action();
		} catch (err) {
			error = errorMessage(err, 'Obnova se nezdařila');
		} finally {
			loading = false;
		}
	}

	const start = () =>
		run(async () => {
			opened = await session.startRecovery(username, code);
			code = '';
		});

	const choosePassword = () =>
		run(async () => {
			await fields?.validate();
			newCode = await newRecoveryCode();
		});

	async function finish() {
		await session.finishRecovery(opened!, password, newCode);
		if (session.user?.passkey_count) {
			toasts.show('Hotovo. Projděte si přístupové klíče a cizí odeberte.');
			await goto('/dashboard/settings/security');
		} else {
			toasts.show('Hotovo. Trezor teď otevírá nové heslo.');
			await goto('/dashboard');
		}
	}
</script>

<svelte:head>
	<title>Obnova přístupu - PassOwl</title>
</svelte:head>

<AuthCard {title} guard="athena">
	{#if newCode && opened}
		<p class="mb-5">
			Starý kód se dokončením obnovy zruší. Uložte si nový, pak se změní i hlavní heslo.
		</p>
		<RecoverySheet
			code={newCode}
			username={opened.username}
			submitText="Dokončit obnovu"
			onConfirm={finish}
		/>
	{:else if opened}
		<form
			class="space-y-5"
			onsubmit={(event) => {
				event.preventDefault();
				choosePassword();
			}}
		>
			<Callout kind="ok">
				<p>Kód souhlasí a data zůstanou, jak jsou. Zvolte nové hlavní heslo.</p>
			</Callout>
			<input type="hidden" name="username" autocomplete="username" value={opened.username} />
			<NewPasswordFields
				bind:this={fields}
				bind:password
				username={opened.username}
				label="Nové hlavní heslo"
			/>
			{#if error}
				<ErrorMessage message={error} />
			{/if}
			<Button type="submit" size="lg" full {loading}>Pokračovat</Button>
		</form>
	{:else}
		<form
			class="space-y-5"
			onsubmit={(event) => {
				event.preventDefault();
				start();
			}}
		>
			<p class="text-muted">
				Do trezoru vás pustí záchranný kód, který jste si uložili. Bez něj ani bez hesla data
				otevřít nejde, ani námi.
			</p>
			<Input
				id="recovery-username"
				label="Uživatelské jméno"
				autocomplete="username"
				autocapitalize="off"
				required
				bind:value={username}
			/>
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
			{#if error}
				<ErrorMessage message={error} />
			{/if}
			<Button type="submit" size="lg" full {loading}>Pokračovat</Button>
		</form>
	{/if}
	{#snippet footer()}
		<a href="/login" class="link inline-flex min-h-11 items-center">Zpět na přihlášení</a>
	{/snippet}
</AuthCard>
