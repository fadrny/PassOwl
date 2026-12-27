<script lang="ts">
	import { page } from '$app/state';
	import Button from '#lib/components/ui/Button.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';

	const missing = $derived(page.status === 404);
</script>

<svelte:head>
	<title>{missing ? 'Stránka nenalezena' : 'Chyba'} - PassOwl</title>
</svelte:head>

<main class="grid flex-1 place-items-center">
	<EmptyState
		art={['masks']}
		heading="h1"
		title={missing ? 'Tahle stránka neexistuje' : 'Něco se pokazilo'}
		text={missing
			? 'Zkontrolujte adresu, nebo začněte znovu z úvodní stránky.'
			: 'Zkuste stránku načíst znovu. Vaše data jsou v pořádku.'}
	>
		<Button href="/" icon="home">Na úvod</Button>
	</EmptyState>
</main>
