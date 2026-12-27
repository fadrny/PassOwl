<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import LoginForm from '#lib/components/forms/LoginForm.svelte';
	import AuthCard from '#lib/components/layout/AuthCard.svelte';

	let registered = $state(false);

	onMount(() => {
		registered = page.url.searchParams.get('registered') === 'true';
	});
</script>

<svelte:head>
	<title>Přihlášení - PassOwl</title>
</svelte:head>

<AuthCard title="Přihlásit se do účtu">
	<LoginForm {registered} />
	{#snippet footer()}
		<p>
			<a href="/recovery" class="link inline-flex min-h-11 items-center">Zapomenuté hlavní heslo</a>
		</p>
		<p class="text-muted">
			Nemáte vytvořený účet? <a href="/register" class="link">Zaregistrujte se</a>
		</p>
	{/snippet}
</AuthCard>
