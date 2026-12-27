<script lang="ts">
	import { goto } from '$app/navigation';
	import Button from '#lib/components/ui/Button.svelte';
	import ErrorMessage from '#lib/components/ui/ErrorMessage.svelte';
	import Input from '#lib/components/ui/Input.svelte';
	import NewPasswordFields from '#lib/components/forms/NewPasswordFields.svelte';
	import { session } from '#lib/session.svelte.ts';
	import { AppError, errorMessage } from '#lib/utils/errors.ts';

	let username = $state('');
	let password = $state('');
	let understood = $state(false);
	let error = $state('');
	let loading = $state(false);
	let fields: NewPasswordFields;

	async function handleSubmit() {
		if (loading) return;
		loading = true;
		error = '';
		try {
			if (!/^[a-z0-9._-]{3,32}$/.test(username.trim().toLowerCase())) {
				throw new AppError(
					'Uživatelské jméno musí mít 3 až 32 znaků: písmena bez diakritiky, číslice, tečka, pomlčka nebo podtržítko'
				);
			}
			await fields.validate();
			await session.register(username, password);
			await goto('/login?registered=true');
		} catch (err) {
			error = errorMessage(err, 'Registrace se nezdařila');
		} finally {
			loading = false;
		}
	}
</script>

<form
	class="space-y-6"
	onsubmit={(event) => {
		event.preventDefault();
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

	<NewPasswordFields bind:this={fields} bind:password {username} />

	<label class="flex gap-3 rounded-md border border-yellow-300 bg-yellow-50 p-3 text-sm">
		<input type="checkbox" class="mt-0.5" required bind:checked={understood} />
		<span>
			Rozumím, že zapomenuté hlavní heslo <strong>nelze obnovit</strong>. Bez něj se k uloženým
			datům nedostanu já ani provozovatel.
		</span>
	</label>

	{#if error}
		<ErrorMessage message={error} />
	{/if}

	<Button type="submit" size="lg" {loading}>
		{loading ? 'Vytváření klíčů...' : 'Registrovat se'}
	</Button>
</form>
