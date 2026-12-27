<script lang="ts">
	import Button from '../ui/Button.svelte';
	import ErrorMessage from '../ui/ErrorMessage.svelte';
	import PasswordInput from '../ui/PasswordInput.svelte';
	import { session } from '#lib/session.svelte.ts';
	import { errorMessage } from '#lib/utils/errors.ts';

	let password = $state('');
	let error = $state('');
	let loading = $state(false);

	async function unlock() {
		if (loading) return;
		loading = true;
		error = '';
		try {
			await session.login(session.username, password);
		} catch (err) {
			error = errorMessage(err, 'Trezor se nepodařilo odemknout');
		} finally {
			loading = false;
		}
	}
</script>

<div class="mx-auto max-w-md px-6 py-24">
	<div class="rounded-lg bg-white p-8 shadow">
		<h1 class="text-xl font-semibold text-gray-900">🦉 Trezor je zamčený</h1>
		<p class="mt-2 mb-6 text-sm text-gray-600">
			Pro pokračování zadejte hlavní heslo uživatele <strong>{session.username}</strong>. Klíče k
			trezoru jsou jen v paměti, proto se po nečinnosti nebo obnovení stránky zamkne.
		</p>
		<form
			class="space-y-6"
			onsubmit={(event) => {
				event.preventDefault();
				unlock();
			}}
		>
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
			<div class="flex justify-between">
				<Button variant="secondary" onclick={() => session.logout()}>Odhlásit se</Button>
				<Button type="submit" {loading}>{loading ? 'Odemykání...' : 'Odemknout'}</Button>
			</div>
		</form>
	</div>
</div>
