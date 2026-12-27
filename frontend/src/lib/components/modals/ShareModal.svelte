<script lang="ts">
	import Modal from './Modal.svelte';
	import Button from '../ui/Button.svelte';
	import ErrorMessage from '../ui/ErrorMessage.svelte';
	import Input from '../ui/Input.svelte';
	import { type PublicUser, type Trust, contacts } from '#lib/contacts.svelte.ts';
	import { AppError, errorMessage } from '#lib/utils/errors.ts';
	import { formatDate } from '#lib/utils/format.ts';
	import { type Credential, vault } from '#lib/vault.svelte.ts';

	let { credential, onClose }: { credential: Credential; onClose: () => void } = $props();

	let username = $state('');
	let found: { user: PublicUser; code: string; trust: Trust } | null = $state.raw(null);
	let busy = $state(false);
	let error = $state('');

	const shares = $derived(vault.sharesOf(credential.id));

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

	const find = () =>
		run(async () => {
			found = null;
			const user = await vault.findUser(username);
			if (shares.some((share) => share.recipient.id === user.id)) {
				throw new AppError('S tímto uživatelem už heslo sdílíte');
			}
			found = { user, code: await contacts.code(user), trust: await contacts.trust(user) };
		}, 'Uživatele se nepodařilo vyhledat');

	const share = () =>
		run(async () => {
			const current = vault.credentials.find((item) => item.id === credential.id);
			if (!found || !current) return;
			await vault.share(current, found.user);
			found = null;
			username = '';
		}, 'Nepodařilo se sdílet heslo');

	function remove(id: number, name: string) {
		const question = `Zrušit sdílení s uživatelem ${name}? Heslo už mohl vidět, zvažte jeho změnu.`;
		if (confirm(question)) run(() => vault.removeShare(id), 'Nepodařilo se zrušit sdílení');
	}
</script>

<Modal open {onClose} title="Sdílet heslo">
	<div class="space-y-6">
		<p class="text-sm text-gray-500">Správa sdílení hesla „{credential.title}“</p>

		<section>
			<h3 class="mb-3 text-sm font-medium text-gray-900">Sdíleno s uživateli ({shares.length})</h3>
			{#if shares.length === 0}
				<p class="rounded-md bg-gray-50 py-4 text-center text-sm text-gray-500">
					Heslo zatím není sdíleno s žádným uživatelem
				</p>
			{:else}
				<ul class="max-h-40 space-y-2 overflow-y-auto">
					{#each shares as item (item.id)}
						<li class="flex items-center justify-between rounded-md bg-gray-50 p-3">
							<div>
								<p class="text-sm font-medium text-gray-900">{item.recipient.username}</p>
								<p class="text-xs text-gray-500">Sdíleno {formatDate(item.createdAt)}</p>
							</div>
							<Button
								variant="secondary"
								size="sm"
								disabled={busy}
								onclick={() => remove(item.id, item.recipient.username)}
							>
								Zrušit sdílení
							</Button>
						</li>
					{/each}
				</ul>
			{/if}
		</section>

		<form
			class="space-y-3 border-t border-gray-200 pt-4"
			onsubmit={(event) => {
				event.preventDefault();
				find();
			}}
		>
			<Input
				id="share-username"
				label="Sdílet s dalším uživatelem"
				placeholder="Zadejte celé uživatelské jméno"
				autocapitalize="off"
				autocomplete="off"
				required
				bind:value={username}
				oninput={() => (found = null)}
			/>
			<Button type="submit" variant="secondary" loading={busy && !found}>Vyhledat</Button>
		</form>

		{#if found}
			<div
				class="space-y-2 rounded-md border p-3 text-sm {found.trust === 'changed'
					? 'border-red-300 bg-red-50 text-red-800'
					: 'border-blue-200 bg-blue-50 text-blue-800'}"
			>
				<p class="font-medium">
					{#if found.trust === 'changed'}
						Pozor, uživatel {found.user.username} má jiný klíč než dříve.
					{:else if contacts.isVerified(found.user.username)}
						{found.user.username}: ověřený kontakt
					{:else}
						{found.user.username}: neověřený kontakt
					{/if}
				</p>
				<p class="font-mono" data-testid="contact-code">{found.code}</p>
				<p>
					{#if found.trust === 'changed'}
						Mohl si založit nový účet, nebo se někdo vydává za něj. Sdílení je zablokované, dokud
						nový kód neporovnáte.
					{:else}
						Porovnejte tento kód s kontaktem osobně nebo po telefonu. Jen tak máte jistotu, že heslo
						neuvidí nikdo jiný.
					{/if}
				</p>
				{#if found.trust === 'changed'}
					<a href="/dashboard/contacts" class="font-medium underline">
						Ověřit nový kód v kontaktech
					</a>
				{:else}
					<Button onclick={share} loading={busy}>Sdílet s uživatelem {found.user.username}</Button>
				{/if}
			</div>
		{/if}

		{#if error}
			<ErrorMessage message={error} />
		{/if}
	</div>

	{#snippet footer()}
		<Button variant="secondary" onclick={onClose}>Zavřít</Button>
	{/snippet}
</Modal>
