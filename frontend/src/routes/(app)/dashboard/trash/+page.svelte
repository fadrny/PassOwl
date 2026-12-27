<script lang="ts">
	import PageHeader from '#lib/components/layout/PageHeader.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import Icon from '#lib/components/ui/Icon.svelte';
	import IconButton from '#lib/components/ui/IconButton.svelte';
	import { askConfirm } from '#lib/confirm.svelte.ts';
	import { toasts } from '#lib/toast.svelte.ts';
	import { plural } from '#lib/utils/format.ts';
	import { TRASH_DAYS, vault } from '#lib/vault.svelte.ts';

	const DAY = 86_400_000;

	let busy = $state(false);

	const items = $derived(
		[
			...vault.trashedCredentials.map((item) => ({
				id: item.id,
				title: item.title,
				subtitle: item.username,
				icon: 'key' as const,
				deletedAt: item.deletedAt!,
				restore: () => vault.restoreCredential(item),
				remove: () => vault.deleteCredentialForever(item.id)
			})),
			...vault.trashedNotes.map((note) => ({
				id: note.id,
				title: note.title,
				subtitle: 'Poznámka',
				icon: 'note' as const,
				deletedAt: note.deletedAt!,
				restore: () => vault.restoreNote(note),
				remove: () => vault.deleteNoteForever(note.id)
			}))
		].sort((a, b) => b.deletedAt.localeCompare(a.deletedAt))
	);
	type Item = (typeof items)[number];

	function remaining(deletedAt: string): string {
		const days = Math.ceil((Date.parse(deletedAt) + TRASH_DAYS * DAY - Date.now()) / DAY);
		return days > 0 ? `zbývá ${days} ${plural(days, 'den', 'dny', 'dní')}` : 'smaže se dnes';
	}

	async function run(action: () => Promise<void>, fallback: string) {
		if (busy) return;
		busy = true;
		try {
			await action();
		} catch (error) {
			toasts.error(error, fallback);
		} finally {
			busy = false;
		}
	}

	const restore = (item: Item) =>
		run(async () => {
			await item.restore();
			toasts.show(`„${item.title}“ je zpátky.`);
		}, 'Záznam se nepodařilo obnovit');

	async function remove(item: Item) {
		const agreed = await askConfirm({
			title: 'Smazat natrvalo?',
			text: `„${item.title}“ už nepůjde obnovit.`,
			action: 'Smazat natrvalo',
			danger: true
		});
		if (agreed) await run(item.remove, 'Záznam se nepodařilo smazat');
	}

	async function empty() {
		const agreed = await askConfirm({
			title: 'Vysypat koš?',
			text: `Natrvalo se smaže vše, co v koši je (${items.length}). Akci nelze vrátit.`,
			action: 'Vysypat koš',
			danger: true
		});
		if (agreed) await run(() => vault.emptyTrash(), 'Koš se nepodařilo vysypat');
	}
</script>

<svelte:head>
	<title>Koš - PassOwl</title>
</svelte:head>

<PageHeader
	title="Koš"
	description="Smazaná hesla a poznámky se po {TRASH_DAYS} dnech odstraní natrvalo."
/>

{#if items.length === 0}
	<div class="card mt-5">
		<EmptyState
			art={['amphora', 'column']}
			title="Koš je prázdný"
			text="Smazané záznamy tu na vás počkají, než zmizí."
		/>
	</div>
{:else}
	<ul class="card divide-line mt-5 divide-y overflow-hidden" aria-label="Koš">
		{#each items as item (item.id)}
			<li class="flex min-h-16 items-center gap-3 py-2 pr-1 pl-4">
				<Icon name={item.icon} class="text-muted size-5" />
				<div class="min-w-0 flex-1">
					<p class="truncate font-semibold">{item.title}</p>
					<p class="text-muted truncate text-sm">
						{[item.subtitle, remaining(item.deletedAt)].filter(Boolean).join(', ')}
					</p>
				</div>
				<Button variant="secondary" size="sm" disabled={busy} onclick={() => restore(item)}>
					Obnovit
				</Button>
				<IconButton
					icon="trash"
					label="Smazat natrvalo {item.title}"
					disabled={busy}
					onclick={() => remove(item)}
				/>
			</li>
		{/each}
	</ul>
	<div class="mt-4">
		<Button variant="secondary" icon="trash" disabled={busy} onclick={empty}>Vysypat koš</Button>
	</div>
{/if}
