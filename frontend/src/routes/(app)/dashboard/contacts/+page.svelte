<script lang="ts">
	import PageHeader from '#lib/components/layout/PageHeader.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import CopyButton from '#lib/components/ui/CopyButton.svelte';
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

<div class="space-y-6">
	<PageHeader
		title="Kontakty"
		description="Porovnáním kódu si ověříte, že sdílíte s opravdovým člověkem a ne s podvrženým klíčem."
	/>

	<section class="rounded-lg bg-white p-6 shadow">
		<h2 class="text-lg font-medium text-gray-900">Váš kód</h2>
		<p class="mt-1 text-sm text-gray-600">
			Přečtěte ho kontaktu po telefonu nebo osobně. Není tajný, ale neposílejte ho přes PassOwl.
		</p>
		{#await ownCode then code}
			<div class="mt-3 flex items-start gap-2">
				<p class="font-mono" data-testid="own-code">{code}</p>
				<CopyButton label="Kopírovat kód" value={code} />
			</div>
		{/await}
	</section>

	<section class="rounded-lg bg-white p-6 shadow">
		<h2 class="text-lg font-medium text-gray-900">Ověřit kontakt</h2>
		<form
			class="mt-4 max-w-md space-y-4"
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
			<div
				class="mt-4 max-w-2xl space-y-3 rounded-md border p-4 text-sm {found.trust === 'changed'
					? 'border-red-300 bg-red-50 text-red-800'
					: 'border-blue-200 bg-blue-50 text-blue-800'}"
			>
				{#if found.trust === 'changed'}
					<p class="font-medium">Klíč uživatele {found.username} se od minula změnil.</p>
					<p>
						Stává se to, když si člověk účet smaže a založí znovu. Stejně by ale vypadal i podvod.
						Nový kód přijměte, jen pokud vám ho přečte osobně nebo po telefonu.
					</p>
				{:else}
					<p class="font-medium">Souhlasí tento kód s tím, který vidí {found.username}?</p>
				{/if}
				<p class="font-mono" data-testid="contact-code">{found.code}</p>
				<Button
					variant={found.trust === 'changed' ? 'danger' : 'primary'}
					loading={busy}
					onclick={confirmCode}
				>
					{found.trust === 'changed' ? 'Kód jsme porovnali, přijmout nový klíč' : 'Kód souhlasí'}
				</Button>
			</div>
		{/if}
	</section>

	<section class="overflow-hidden rounded-lg bg-white shadow">
		<h2 class="border-b border-gray-200 bg-gray-50 px-6 py-4 text-lg font-medium text-gray-900">
			Známé kontakty ({list.length})
		</h2>
		{#if list.length === 0}
			<p class="p-6 text-sm text-gray-500">
				Kontakt se sem přidá, jakmile s někým začnete sdílet hesla.
			</p>
		{:else}
			<ul class="divide-y divide-gray-200">
				{#each list as [name, contact] (name)}
					<li class="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
						<div>
							<p class="text-sm font-medium text-gray-900">{name}</p>
							<p class="text-sm {contact.verified ? 'text-green-700' : 'text-gray-500'}">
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
