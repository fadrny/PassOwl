<script lang="ts">
	import { goto } from '$app/navigation';
	import PageHeader from '#lib/components/layout/PageHeader.svelte';
	import RecoveryCode from '#lib/components/settings/RecoveryCode.svelte';

	const leave = () => goto('/dashboard');
</script>

<svelte:head>
	<title>Záchranný kód - PassOwl</title>
</svelte:head>

<div class="mx-auto max-w-2xl">
	<PageHeader
		title="Ještě jedna důležitá věc"
		description="Heslo k trezoru znáte jen vy, a kdybyste ho zapomněli, nikdo vám ho neobnoví. Proto si teď uložte záchranný kód."
	/>
	<div class="mt-5"><RecoveryCode onSaved={leave} /></div>
	<p class="mt-4 text-center">
		<a href="/dashboard" class="link inline-flex min-h-11 items-center">Udělám to později</a>
	</p>
</div>
