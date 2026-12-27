<script lang="ts">
	import SettingsCard from './SettingsCard.svelte';
	import {
		LOCK_OPTIONS,
		type LockMinutes,
		type Theme,
		preferences
	} from '#lib/preferences.svelte.ts';

	const THEMES: { value: Theme; label: string }[] = [
		{ value: 'system', label: 'Podle zařízení' },
		{ value: 'light', label: 'Světlý' },
		{ value: 'dark', label: 'Tmavý' }
	];
</script>

{#snippet choice(name: string, label: string, checked: boolean, choose: () => void)}
	<label
		class="flex min-h-11 flex-1 items-center gap-3 rounded-lg px-3 ring-inset {checked
			? 'bg-accent-soft ring-accent-ink ring-2'
			: 'ring-line hover:bg-sunken ring-1'}"
	>
		<input type="radio" class="check rounded-full!" {name} {checked} onchange={choose} />
		<span class="whitespace-nowrap">{label}</span>
	</label>
{/snippet}

<SettingsCard title="Vzhled" description="Platí jen pro tento prohlížeč.">
	<div class="flex flex-col gap-2 sm:flex-row" role="radiogroup" aria-label="Vzhled">
		{#each THEMES as { value, label } (value)}
			{@render choice('theme', label, preferences.theme === value, () =>
				preferences.setTheme(value)
			)}
		{/each}
	</div>
</SettingsCard>

<SettingsCard
	title="Zamknout po nečinnosti"
	description="Po této době bez práce se trezor zamkne. Na sdíleném počítači volte co nejkratší. Platí jen pro tento prohlížeč."
>
	<div class="flex flex-wrap gap-2" role="radiogroup" aria-label="Zamknout po nečinnosti">
		{#each LOCK_OPTIONS as minutes (minutes)}
			{@render choice('lock', `${minutes} minut`, preferences.lockMinutes === minutes, () =>
				preferences.setLockMinutes(minutes as LockMinutes)
			)}
		{/each}
	</div>
</SettingsCard>
