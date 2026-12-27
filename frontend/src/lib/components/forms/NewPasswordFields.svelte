<script lang="ts">
	import Button from '../ui/Button.svelte';
	import PasswordInput from '../ui/PasswordInput.svelte';
	import StrengthMeter from '../ui/StrengthMeter.svelte';
	import { AppError } from '#lib/utils/errors.ts';
	import { generatePassphrase } from '#lib/utils/generate-password.ts';
	import { type Strength, checkStrength } from '#lib/utils/password-strength.ts';

	interface Props {
		password: string;
		username: string;
		label?: string;
	}

	let { password = $bindable(), username, label = 'Hlavní heslo' }: Props = $props();

	const id = $props.id();

	let confirmation = $state('');
	let shown = $state(false);
	let strength: Strength | null = $state.raw(null);

	$effect(() => {
		const [current, name] = [password, username];
		if (!current) {
			strength = null;
			return;
		}
		const timer = setTimeout(async () => {
			const result = await checkStrength(current, name);
			if (current === password) strength = result;
		}, 150);
		return () => clearTimeout(timer);
	});

	async function suggestWords() {
		password = await generatePassphrase(6);
		// Návrh je potřeba vidět, aby si ho člověk mohl zapsat nebo zapamatovat
		shown = true;
	}

	export async function validate() {
		const result = await checkStrength(password, username);
		strength = result;
		if (!result.ok) throw new AppError(`Hlavní heslo je příliš slabé. ${result.hint}`.trim());
		if (password !== confirmation) throw new AppError('Hesla se neshodují');
	}
</script>

<div>
	<PasswordInput
		{id}
		{label}
		autocomplete="new-password"
		required
		bind:shown
		bind:value={password}
	/>
	{#if strength}
		<StrengthMeter {strength} />
	{:else}
		<p class="text-muted mt-2 text-sm">
			Alespoň 12 znaků. Nejlépe se pamatuje několik náhodných slov.
		</p>
	{/if}
	<Button variant="ghost" size="sm" icon="refresh" onclick={suggestWords}>
		Navrhnout náhodná slova
	</Button>
</div>

<PasswordInput
	id="{id}-confirmation"
	label="{label} pro kontrolu"
	autocomplete="new-password"
	required
	bind:value={confirmation}
/>
