<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import Button from '#lib/components/ui/Button.svelte';
	import Icon from '#lib/components/ui/Icon.svelte';
	import MotionToggle from '#lib/components/ui/MotionToggle.svelte';
	import Plate from '#lib/components/ui/Plate.svelte';
	import type { IconName } from '#lib/components/ui/icons.ts';
	import { hang, prepare, visit } from '#lib/gallery.ts';

	const sky = visit.arriving && page.data.picture ? page.data.picture : hang('sky');
	const turn = page.data.turn ?? 0;

	// Odtud se chodí ke dveřím, tak ať u nich stráž už stojí
	onMount(() => {
		const timer = setTimeout(() => {
			prepare('guardian');
			prepare('host');
		}, 1000);
		return () => clearTimeout(timer);
	});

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

<div
	class="mx-auto grid w-full max-w-7xl flex-1 px-5 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-center"
>
	<!-- Mince s Athéninou sovou místo Měsíce, za ní se otáčí jižní nebo severní půlka Dürerovy oblohy -->
	<div
		class="relative isolate mx-auto aspect-square w-full max-w-md max-lg:-mb-6 lg:order-2 lg:-mr-24 lg:w-[calc(100%+6rem)] lg:max-w-none"
	>
		<div class="rising absolute inset-0">
			<div class="turning absolute inset-0" style="--from: {turn}deg"><Plate name={sky} /></div>
		</div>
		<Plate name="owl-paper" class="text-ground" />
		<Plate name="owl" class="dark-hidden z-1" />
		<Plate name="owl-night" class="light-hidden z-1" />
		<Plate name="owl-gold" class="owl-gold text-gold" />
		<Plate name="owl-eyes" class="owl-gold owl-eyes text-gold" />
		<MotionToggle
			class="bg-ground still:px-2 absolute! right-[14%] bottom-[14%] z-3 max-lg:right-0 max-lg:bottom-6"
		/>
	</div>

	<div class="relative pb-10 lg:py-16">
		<h1 class="font-display text-[clamp(6rem,14vw,12.5rem)] leading-[0.8] font-bold">PassOwl</h1>
		<p class="mt-6 max-w-md text-xl text-pretty">
			Aplikace pro ukládání, správu a sdílení hesel s&nbsp;koncovým šifrováním
		</p>
		<div class="mt-8 flex flex-wrap gap-3">
			<Button href="/login" size="lg">Přihlásit se</Button>
			<Button href="/register" size="lg" variant="secondary">Registrovat se</Button>
		</div>
	</div>
</div>

<div class="border-ink bg-surface border-t-2">
	<ul
		class="divide-ink mx-auto grid max-w-7xl px-5 max-md:divide-y-2 sm:px-8 md:grid-cols-3 md:divide-x-2"
	>
		{#each FEATURES as { icon, title, text } (title)}
			<li class="py-6 md:px-6 md:first:pl-0 md:last:pr-0 lg:px-8 lg:py-8">
				<Icon name={icon} class="size-7" />
				<h2 class="font-display mt-3 text-3xl leading-none font-bold">{title}</h2>
				<p class="text-muted mt-2 max-w-prose">{text}</p>
			</li>
		{/each}
	</ul>
</div>
