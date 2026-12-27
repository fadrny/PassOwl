<script lang="ts">
	import PageHeader from '#lib/components/layout/PageHeader.svelte';
	import CredentialModal from '#lib/components/modals/CredentialModal.svelte';
	import ShareModal from '#lib/components/modals/ShareModal.svelte';
	import PasswordTable from '#lib/components/tables/PasswordTable.svelte';
	import SharedPasswordTable from '#lib/components/tables/SharedPasswordTable.svelte';
	import type { Credential } from '#lib/vault.svelte.ts';

	let editing: Credential | 'new' | null = $state.raw(null);
	let sharing: Credential | null = $state.raw(null);
</script>

<svelte:head>
	<title>Hesla - PassOwl</title>
</svelte:head>

<div class="space-y-6">
	<PageHeader
		title="Hesla"
		description="Spravujte svá hesla bezpečně a na jednom místě."
		buttonText="Přidat nové heslo"
		onButtonClick={() => (editing = 'new')}
	/>
	<PasswordTable onEdit={(item) => (editing = item)} onShare={(item) => (sharing = item)} />
	<SharedPasswordTable />
</div>

{#if editing}
	<CredentialModal
		credential={editing === 'new' ? undefined : editing}
		onClose={() => (editing = null)}
	/>
{/if}
{#if sharing}
	<ShareModal credential={sharing} onClose={() => (sharing = null)} />
{/if}
