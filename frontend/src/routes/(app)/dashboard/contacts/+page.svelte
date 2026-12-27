<script lang="ts">
	import PageHeader from '#lib/components/layout/PageHeader.svelte';
	import Avatar from '#lib/components/ui/Avatar.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Callout from '#lib/components/ui/Callout.svelte';
	import ContactCode from '#lib/components/ui/ContactCode.svelte';
	import CopyButton from '#lib/components/ui/CopyButton.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import ErrorMessage from '#lib/components/ui/ErrorMessage.svelte';
	import Input from '#lib/components/ui/Input.svelte';
	import { type Trust, contacts } from '#lib/contacts.svelte.ts';
	import { fingerprint } from '#lib/crypto/identity.ts';
	import { session } from '#lib/session.svelte.ts';
	import { errorMessage } from '#lib/utils/errors.ts';
	import { formatDate } from '#lib/utils/format.ts';
	import { vault } from '#lib/vault.svelte.ts';

	const collator = new Intl.Collator('cs', { numeric: true });

	let username = $state('');
	let found: { username: string; code: string; trust: Trust } | null = $state.raw(null);
	let busy = $state(false);
	let error = $state('');

	const { identity } = session.keys;
	const ownCode = fingerprint(identity.username, identity);
	const list = $derived(Object.entries(contacts.book).sort(([a], [b]) => collator.compare(a, b)));

	async function run(action: () => Promise<void>, fallback: string) {
		if (busy) return;
		busy = true;
		error = '';
		try {
			await action();
		} catch (err) {
			error = errorMessage(err, fallback);
		} finally {
			busy = false;
		}
	}

	const find = (name: string) =>
		run(async () => {
			found = null;
			const user = await vault.findUser(name);
			found = {
				username: user.username,
				code: await contacts.code(user),
				trust: await contacts.trust(user)
			};
		}, 'Kontakt se nepodařilo načíst');

	const confirmCode = () =>
		run(async () => {
			if (!found) return;
			await contacts.verify(found.username, found.code);
			found = null;
			username = '';
			// Přijatý klíč může zpřístupnit hesla, která byla kvůli jeho změně skrytá
			await vault.load();
		}, 'Kontakt se nepodařilo uložit');
</script>

<svelte:head>
	<title>Kontakty - PassOwl</title>
</svelte:head>

<PageHeader
	title="Kontakty"
	description="Porovnáním kódu si ověříte, že sdílíte s opravdovým člověkem a ne s podvrženým klíčem."
/>

<div class="mt-5 grid gap-5 lg:grid-cols-2 lg:items-start">
	<div class="space-y-5">
		<section class="card p-5">
			<h2 class="text-lg font-bold">Váš kód</h2>
			<p class="text-muted mt-1">
				Přečtěte ho kontaktu po telefonu nebo osobně. Není tajný, ale neposílejte ho přes PassOwl.
			</p>
			{#await ownCode then code}
				<div class="bg-sunken mt-3 flex items-center gap-2 py-1 pr-1 pl-3">
					<div class="flex-1"><ContactCode {code} testid="own-code" /></div>
					<CopyButton label="Kopírovat kód" value={code} />
				</div>
			{/await}
		</section>

		<section class="card p-5">
			<h2 class="text-lg font-bold">Ověřit kontakt</h2>
			<form
				class="mt-3 space-y-4"
				onsubmit={(event) => {
					event.preventDefault();
					find(username);
				}}
			>
				<Input
					id="contact-username"
					label="Uživatelské jméno"
					autocapitalize="off"
					autocomplete="off"
					required
					bind:value={username}
				/>
				<Button type="submit" loading={busy && !found}>Zobrazit kód</Button>
				{#if error}
					<ErrorMessage message={error} />
				{/if}
			</form>

			{#if found}
				<div class="mt-4">
					<Callout kind={found.trust === 'changed' ? 'danger' : 'info'}>
						{#if found.trust === 'changed'}
							<p class="font-semibold">Klíč uživatele {found.username} se od minula změnil.</p>
							<p>
								Stává se to, když si člověk účet smaže a založí znovu. Stejně by ale vypadal i
								podvod. Nový kód přijměte, jen pokud vám ho přečte osobně nebo po telefonu.
							</p>
						{:else}
							<p class="font-semibold">Souhlasí tento kód s tím, který vidí {found.username}?</p>
						{/if}
						<ContactCode code={found.code} />
						<Button
							variant={found.trust === 'changed' ? 'danger' : 'primary'}
							loading={busy}
							onclick={confirmCode}
						>
							{found.trust === 'changed'
								? 'Kód jsme porovnali, přijmout nový klíč'
								: 'Kód souhlasí'}
						</Button>
					</Callout>
				</div>
			{/if}
		</section>
	</div>

	<section class="card overflow-hidden">
		<h2 class="border-line border-b px-5 py-4 text-lg font-bold">
			Známé kontakty ({list.length})
		</h2>
		{#if list.length === 0}
			<EmptyState
				art={['hands']}
				title="Zatím nikoho neznáte"
				text="Kontakt se sem přidá, jakmile s někým začnete sdílet hesla."
				heading="h3"
			/>
		{:else}
			<ul class="divide-line divide-y">
				{#each list as [name, contact] (name)}
					<li class="flex items-center gap-3 px-5 py-3">
						<Avatar username={name} />
						<div class="min-w-0 flex-1">
							<p class="truncate font-semibold">{name}</p>
							<p class="text-sm {contact.verified ? 'text-ok-ink' : 'text-muted'}">
								{contact.verified ? 'Ověřený' : 'Neověřený'} od {formatDate(contact.since)}
							</p>
						</div>
						<Button variant="secondary" size="sm" disabled={busy} onclick={() => find(name)}>
							{contact.verified ? 'Zkontrolovat' : 'Ověřit'}
						</Button>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</div>
