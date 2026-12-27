<script lang="ts">
	import RecoverySheet from '../forms/RecoverySheet.svelte';
	import PasswordInput from '../ui/PasswordInput.svelte';
	import SettingsCard from './SettingsCard.svelte';
	import SettingsForm from './SettingsForm.svelte';
	import { session } from '#lib/session.svelte.ts';
	import { toasts } from '#lib/toast.svelte.ts';
	import { formatDate } from '#lib/utils/format.ts';

	let { onSaved }: { onSaved?: () => void } = $props();

	let password = $state('');

	const createdAt = $derived(session.user?.recovery_created_at);
	const description = $derived(
		createdAt
			? `Máte ho od ${formatDate(createdAt)}. Pomůže, když zapomenete hlavní heslo nebo přijdete o telefon. Nový kód ten starý zruší.`
			: 'Jediná cesta zpět do trezoru, když zapomenete hlavní heslo nebo přijdete o telefon. My vám heslo obnovit neumíme.'
	);

	async function prepare() {
		session.recoveryDraft = await session.prepareRecovery(password);
		password = '';
	}
</script>

{#if session.recoveryDraft}
	{const draft = $derived(session.recoveryDraft)}
	<SettingsCard title="Záchranný kód" {description}>
		<RecoverySheet
			code={draft.code}
			username={session.username}
			onConfirm={async () => {
				await draft.save();
				toasts.show('Záchranný kód platí. Dobře ho schovejte.');
				onSaved?.();
			}}
		/>
	</SettingsCard>
{:else}
	<SettingsForm
		title="Záchranný kód"
		{description}
		submitText={createdAt ? 'Vytvořit nový kód' : 'Vytvořit záchranný kód'}
		onSubmit={prepare}
	>
		<PasswordInput
			id="recovery-password"
			label="Hlavní heslo"
			autocomplete="current-password"
			required
			bind:value={password}
		/>
	</SettingsForm>
{/if}
