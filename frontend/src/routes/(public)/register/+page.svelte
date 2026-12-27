<script lang="ts">
	import RegisterForm from '#lib/components/forms/RegisterForm.svelte';
	import AuthCard from '#lib/components/layout/AuthCard.svelte';
</script>

<svelte:head>
	<title>Registrace - PassOwl</title>
</svelte:head>

<AuthCard title="Vytvořit nový účet" guard="athena">
	<RegisterForm />
	{#snippet footer()}
		<p class="text-muted">Již máte účet? <a href="/login" class="link">Přihlaste se</a></p>
	{/snippet}
</AuthCard>
