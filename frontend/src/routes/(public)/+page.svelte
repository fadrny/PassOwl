<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Icon from '#lib/components/ui/Icon.svelte';
	import Owl from '#lib/components/ui/Owl.svelte';
	import type { IconName } from '#lib/components/ui/icons.ts';

	const FEATURES: { icon: IconName; title: string; text: string }[] = [
		{
			icon: 'lock',
			title: 'Čtete jen vy',
			text: 'Hesla se šifrují ve vašem prohlížeči. Na server odchází jen data, která bez hlavního hesla nikdo neotevře, ani provozovatel.'
		},
		{
			icon: 'users',
			title: 'Sdílení, které si ověříte',
			text: 'Heslo pošlete jinému uživateli zašifrované přímo pro něj. Porovnáním kódu si ověříte, že ho dostane opravdu on.'
		},
		{
			icon: 'download',
			title: 'Data zůstávají vaše',
			text: 'Hesla přenesete z prohlížeče nebo z Bitwardenu. Zálohu si kdykoli stáhnete jako zašifrovaný soubor.'
		}
	];
</script>

<svelte:head>
	<title>PassOwl - správce hesel</title>
</svelte:head>

<div class="mx-auto my-auto w-full max-w-5xl">
	<div class="flex flex-col items-center text-center">
		<Owl class="size-24 sm:size-28" />
		<h1 class="mt-5 text-5xl font-bold tracking-tight sm:text-7xl">PassOwl</h1>
		<p class="text-muted mt-6 max-w-xl text-lg text-pretty sm:text-xl">
			Aplikace pro ukládání, správu a sdílení hesel s koncovým šifrováním
		</p>
		<div class="mt-8 flex flex-wrap justify-center gap-3">
			<Button href="/login" size="lg">Přihlásit se</Button>
			<Button href="/register" size="lg" variant="secondary">Registrovat se</Button>
		</div>
	</div>

	<ul class="mt-16 grid gap-8 md:grid-cols-3">
		{#each FEATURES as { icon, title, text } (title)}
			<li>
				<Icon name={icon} class="text-accent-ink size-7" />
				<h2 class="mt-3 text-lg font-bold">{title}</h2>
				<p class="text-muted mt-1">{text}</p>
			</li>
		{/each}
	</ul>
</div>
