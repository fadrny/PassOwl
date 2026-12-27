<script lang="ts">
	import { page } from '$app/state';
	import PageHeader from '#lib/components/layout/PageHeader.svelte';
	import ChangeAvatar from '#lib/components/settings/ChangeAvatar.svelte';
	import ChangePassword from '#lib/components/settings/ChangePassword.svelte';
	import DeleteAccount from '#lib/components/settings/DeleteAccount.svelte';
	import DevicePreferences from '#lib/components/settings/DevicePreferences.svelte';
	import ExportVault from '#lib/components/settings/ExportVault.svelte';
	import ImportVault from '#lib/components/settings/ImportVault.svelte';
	import Passkeys from '#lib/components/settings/Passkeys.svelte';
	import RecentActivity from '#lib/components/settings/RecentActivity.svelte';
	import RecoveryCode from '#lib/components/settings/RecoveryCode.svelte';
	import SettingsForm from '#lib/components/settings/SettingsForm.svelte';
	import TrustedDevices from '#lib/components/settings/TrustedDevices.svelte';
	import TwoFactor from '#lib/components/settings/TwoFactor.svelte';
	import Icon from '#lib/components/ui/Icon.svelte';
	import type { IconName } from '#lib/components/ui/icons.ts';
	import { session } from '#lib/session.svelte.ts';

	const SECTIONS: { id: string; label: string; icon: IconName }[] = [
		{ id: 'security', label: 'Zabezpečení', icon: 'shield' },
		{ id: 'devices', label: 'Zařízení', icon: 'device' },
		{ id: 'backups', label: 'Zálohy a přenos', icon: 'download' },
		{ id: 'appearance', label: 'Vzhled a zamykání', icon: 'eye' },
		{ id: 'account', label: 'Účet', icon: 'user' }
	];

	const section = $derived(
		SECTIONS.find(({ id }) => id === page.params.section)?.id ?? SECTIONS[0].id
	);
</script>

<svelte:head>
	<title>Nastavení - PassOwl</title>
</svelte:head>

<PageHeader title="Nastavení" />

<div class="mt-5 gap-8 lg:grid lg:grid-cols-[14rem_minmax(0,1fr)] lg:items-start">
	<nav
		class="-mx-4 mb-5 flex [scrollbar-width:none] gap-1 overflow-x-auto px-4 sm:mx-0 sm:px-0 lg:mb-0 lg:flex-col"
		aria-label="Části nastavení"
	>
		{#each SECTIONS as { id, label, icon } (id)}
			{const active = $derived(id === section)}
			<a
				href="/dashboard/settings/{id}"
				aria-current={active ? 'page' : undefined}
				class="flex min-h-11 shrink-0 items-center gap-3 rounded-lg px-3 font-semibold {active
					? 'bg-accent-soft text-accent-ink'
					: 'text-muted hover:bg-sunken hover:text-ink'}"
			>
				<Icon name={icon} />
				{label}
			</a>
		{/each}
	</nav>

	<div class="space-y-5">
		{#if section === 'security'}
			<Passkeys />
			<RecoveryCode />
			<TwoFactor />
			<ChangePassword />
		{:else if section === 'devices'}
			{#if session.user?.two_factor}
				<TrustedDevices />
			{/if}
			<RecentActivity />
			<SettingsForm
				title="Odhlásit všechna zařízení"
				description="Použijte, když jste se zapomněli odhlásit jinde. Odhlásí i toto zařízení."
				submitText="Odhlásit všude"
				onSubmit={() => session.logoutEverywhere()}
			/>
		{:else if section === 'backups'}
			<ExportVault />
			<ImportVault />
		{:else if section === 'appearance'}
			<DevicePreferences />
		{:else}
			<ChangeAvatar />
			<DeleteAccount />
		{/if}
	</div>
</div>
