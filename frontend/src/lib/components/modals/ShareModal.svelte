<script lang="ts">
	import Modal from './Modal.svelte';
	import Avatar from '../ui/Avatar.svelte';
	import Button from '../ui/Button.svelte';
	import Callout from '../ui/Callout.svelte';
	import ContactCode from '../ui/ContactCode.svelte';
	import ErrorMessage from '../ui/ErrorMessage.svelte';
	import Input from '../ui/Input.svelte';
	import { askConfirm } from '#lib/confirm.svelte.ts';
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
	const current = $derived(vault.credentials.find((item) => item.id === credential.id));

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
			if (!found || !current) return;
			await vault.share(current, found.user);
			found = null;
			username = '';
		}, 'Nepodařilo se sdílet heslo');

	const shareExtras = (value: boolean) =>
		run(async () => {
			if (current) await vault.updateCredential(current, { shareExtras: value });
		}, 'Nepodařilo se změnit, co sdílíte');

	async function remove(id: number, name: string) {
		const agreed = await askConfirm({
			title: 'Zrušit sdílení?',
			text: `${name} heslo „${credential.title}“ už neuvidí. Mohl si ho ale opsat, proto ho raději změňte.`,
			action: 'Zrušit sdílení',
			danger: true
		});
		if (agreed) run(() => vault.removeShare(id), 'Nepodařilo se zrušit sdílení');
	}
</script>

<Modal {onClose} title="Sdílet heslo {credential.title}">
	<div class="space-y-5">
		<form
			class="space-y-3"
			onsubmit={(event) => {
				event.preventDefault();
				find();
			}}
		>
			<Input
				id="share-username"
				label="Sdílet s dalším uživatelem"
				placeholder="Celé uživatelské jméno"
				autocapitalize="off"
				autocomplete="off"
				required
				bind:value={username}
				oninput={() => (found = null)}
			/>
			{#if !found}
				<Button type="submit" variant="secondary" icon="search" loading={busy}>Vyhledat</Button>
			{/if}
		</form>

		{#if found}
			<Callout kind={found.trust === 'changed' ? 'danger' : 'info'}>
				<p class="font-semibold">
					{#if found.trust === 'changed'}
						Pozor, uživatel {found.user.username} má jiný klíč než dříve.
					{:else if contacts.isVerified(found.user.username)}
						{found.user.username}: ověřený kontakt
					{:else}
						{found.user.username}: neověřený kontakt
					{/if}
				</p>
				<ContactCode code={found.code} />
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
					<a href="/dashboard/contacts" class="font-semibold underline">
						Ověřit nový kód v kontaktech
					</a>
				{:else}
					<Button onclick={share} loading={busy}>Sdílet s uživatelem {found.user.username}</Button>
				{/if}
			</Callout>
		{/if}

		{#if error}
			<ErrorMessage message={error} />
		{/if}

		<label class="flex items-start gap-3">
			<input
				type="checkbox"
				class="check mt-0.5"
				disabled={busy}
				checked={current?.shareExtras}
				onchange={async (event) => {
					const input = event.currentTarget;
					await shareExtras(input.checked);
					// Po chybě musí zaškrtnutí odpovídat tomu, co se opravdu sdílí
					input.checked = current?.shareExtras ?? false;
				}}
			/>
			<span>
				Sdílet i poznámku, vlastní pole a ověřovací kódy
				<span class="text-muted block text-sm">
					Platí pro všechny, se kterými toto heslo sdílíte. Dřívější hesla nevidí nikdy.
				</span>
			</span>
		</label>

		<section class="border-line border-t pt-4">
			<h3 class="font-semibold">Sdíleno s uživateli ({shares.length})</h3>
			{#if shares.length === 0}
				<p class="text-muted mt-1 text-sm">Heslo zatím vidíte jen vy.</p>
			{:else}
				<ul class="divide-line mt-2 divide-y">
					{#each shares as item (item.id)}
						<li class="flex items-center gap-3 py-2">
							<Avatar username={item.recipient.username} />
							<div class="min-w-0 flex-1">
								<p class="truncate font-semibold">{item.recipient.username}</p>
								<p class="text-muted text-sm">Od {formatDate(item.createdAt)}</p>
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
	</div>
</Modal>
