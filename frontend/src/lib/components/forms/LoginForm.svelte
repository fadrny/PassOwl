<script lang="ts">
	import { goto } from '$app/navigation';
	import Button from '#lib/components/ui/Button.svelte';
	import ErrorMessage from '#lib/components/ui/ErrorMessage.svelte';
	import Input from '#lib/components/ui/Input.svelte';
	import PasswordInput from '#lib/components/ui/PasswordInput.svelte';
	import { session } from '#lib/session.svelte.ts';
	import { errorMessage } from '#lib/utils/errors.ts';

	let { showSuccessMessage = false }: { showSuccessMessage?: boolean } = $props();

	let username = $state('');
	let password = $state('');
	let error = $state('');
	let loading = $state(false);

	async function handleSubmit() {
		if (loading) return;
		loading = true;
		error = '';
		try {
			await session.login(username, password);
			await goto('/dashboard');
		} catch (err) {
			error = errorMessage(err, 'Přihlášení se nezdařilo');
		} finally {
			loading = false;
		}
	}
</script>

{#if showSuccessMessage}
	<div class="mb-4 rounded-md bg-green-50 p-4">
		<div class="flex">
			<svg class="h-5 w-5 text-green-400" viewBox="0 0 20 20" fill="currentColor">
				<path
					fill-rule="evenodd"
					d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.236 4.53L7.53 10.23a.75.75 0 00-1.06 1.06l2.25 2.25a.75.75 0 001.14-.094l3.75-5.25z"
					clip-rule="evenodd"
				></path>
			</svg>
			<div class="ml-3">
				<p class="text-sm font-medium text-green-800">
					Registrace byla úspěšná! Nyní se můžete přihlásit.
				</p>
			</div>
		</div>
	</div>
{/if}

<form
	class="space-y-6"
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

	<Button type="submit" variant="primary" size="lg" disabled={loading} {loading}>
		{loading ? 'Přihlašování...' : 'Přihlásit se'}
	</Button>
</form>
