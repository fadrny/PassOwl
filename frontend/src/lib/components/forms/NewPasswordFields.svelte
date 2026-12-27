<script lang="ts">
	import PasswordInput from '../ui/PasswordInput.svelte';
	import StrengthMeter from '../ui/StrengthMeter.svelte';
	import { AppError } from '#lib/utils/errors.ts';
	import { type Strength, checkStrength } from '#lib/utils/password-strength.ts';

	interface Props {
		password: string;
		username: string;
		label?: string;
	}

	let { password = $bindable(), username, label = 'Hlavní heslo' }: Props = $props();

	let confirmation = $state('');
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

	export async function validate() {
		const result = await checkStrength(password, username);
		strength = result;
		if (!result.ok) throw new AppError(`Hlavní heslo je příliš slabé. ${result.hint}`.trim());
		if (password !== confirmation) throw new AppError('Hesla se neshodují');
	}
</script>

<div>
	<PasswordInput
		id="new-password"
		{label}
		autocomplete="new-password"
		required
		bind:value={password}
	/>
	{#if strength}
		<StrengthMeter {strength} />
	{:else}
		<p class="mt-2 text-sm text-gray-500">
			Alespoň 12 znaků. Nejlépe se pamatuje několik náhodných slov.
		</p>
	{/if}
</div>

<PasswordInput
	id="new-password-confirmation"
	label="{label} pro kontrolu"
	autocomplete="new-password"
	required
	bind:value={confirmation}
/>
