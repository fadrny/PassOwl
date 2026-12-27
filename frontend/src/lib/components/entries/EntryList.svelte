<script lang="ts">
	import CopyButton from '../ui/CopyButton.svelte';
	import CategoryBadge from '../ui/CategoryBadge.svelte';
	import Icon from '../ui/Icon.svelte';
	import Tile from '../ui/Tile.svelte';
	import { parseTotp, totpCode } from '#lib/crypto/totp.ts';
	import type { Entry } from '#lib/entries.ts';
	import { AppError } from '#lib/utils/errors.ts';
	import { vault } from '#lib/vault.svelte.ts';

	interface Props {
		entries: Entry[];
		openKey?: string;
		onOpen: (entry: Entry) => void;
	}

	let { entries, openKey, onOpen }: Props = $props();

	const STEP = 60;
	let limit = $state(STEP);
	const visible = $derived(entries.slice(0, limit));

	const isBroken = (entry: Entry) =>
		entry.kind === 'own' ? entry.item.broken : entry.item.problem !== undefined;

	async function currentCode(entry: Entry): Promise<string> {
		const totp = parseTotp((await vault.open(entry)).totp);
		if (!totp) throw new AppError('Klíč pro ověřovací kódy je poškozený');
		return totpCode(totp, Date.now());
	}

	/** Dlouhý trezor se vykresluje po částech, jak se uživatel blíží ke konci. */
	function growWhenVisible(element: HTMLElement) {
		const observer = new IntersectionObserver(
			([entry]) => {
				if (entry.isIntersecting) limit += STEP;
			},
			{ rootMargin: '600px' }
		);
		observer.observe(element);
		return () => observer.disconnect();
	}
</script>

<ul class="card divide-line divide-y overflow-hidden" aria-label="Hesla">
	{#each visible as entry (entry.key)}
		{const open = $derived(entry.key === openKey)}
		{const broken = $derived(isBroken(entry))}
		<li
			class="@container flex items-center pr-1 {open
				? 'bg-accent-soft'
				: 'hover:bg-sunken focus-within:bg-sunken'}"
		>
			<button
				type="button"
				data-entry
				class="flex min-h-16 min-w-0 flex-1 items-center gap-3 py-2.5 pl-3 text-left sm:pl-4"
				aria-current={open ? 'true' : undefined}
				onclick={() => onOpen(entry)}
			>
				{#if broken}
					<span
						class="bg-danger-soft text-danger-ink flex size-10 shrink-0 items-center justify-center rounded-lg"
					>
						<Icon name="warning" />
					</span>
				{:else}
					<Tile title={entry.title} />
				{/if}
				<span class="min-w-0 flex-1">
					<span class="flex items-center gap-1.5">
						<span class="truncate font-semibold">{entry.title}</span>
						{#if entry.favorite}
							<Icon name="star" filled class="text-moon size-3.5" />
							<span class="sr-only">(oblíbené)</span>
						{/if}
					</span>
					<span class="text-muted block truncate text-sm">
						{#if entry.kind === 'shared'}
							<span class="text-accent-ink font-semibold">od {entry.item.sender}</span>
						{/if}
						{entry.username}
					</span>
				</span>
				{#if entry.kind === 'own' && entry.category}
					<span class="hidden shrink-0 @md:block">
						<CategoryBadge name={entry.category.name} color={entry.category.color} />
					</span>
				{/if}
			</button>
			{#if !broken}
				{#if entry.hasTotp}
					<span class="hidden @md:block">
						<CopyButton
							icon="clock"
							label="Kopírovat ověřovací kód"
							value={() => currentCode(entry)}
							secret
						/>
					</span>
				{/if}
				{#if entry.username}
					<CopyButton icon="user" label="Kopírovat uživatelské jméno" value={entry.username} />
				{/if}
				<CopyButton
					icon="key"
					label="Kopírovat heslo"
					value={async () => (await vault.open(entry)).password}
					secret
				/>
			{/if}
		</li>
	{/each}
</ul>
{#if entries.length > limit}
	<div {@attach growWhenVisible} class="h-10" aria-hidden="true"></div>
{/if}
