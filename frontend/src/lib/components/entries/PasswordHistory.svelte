<script lang="ts">
	import SecretField from './SecretField.svelte';
	import Button from '../ui/Button.svelte';
	import Icon from '../ui/Icon.svelte';
	import IconButton from '../ui/IconButton.svelte';
	import { askConfirm } from '#lib/confirm.svelte.ts';
	import type { OldPassword } from '#lib/record.ts';
	import { toasts } from '#lib/toast.svelte.ts';
	import { formatDateTime } from '#lib/utils/format.ts';
	import { type Credential, vault } from '#lib/vault.svelte.ts';

	let { credential, history }: { credential: Credential; history: OldPassword[] } = $props();

	async function restore({ password }: OldPassword) {
		const agreed = await askConfirm({
			title: 'Vrátit starší heslo?',
			text: 'Současné heslo se přesune do dřívějších. Na samotném webu se tím nic nezmění.',
			action: 'Vrátit heslo'
		});
		if (!agreed) return;
		try {
			await vault.updateCredential(credential, { password });
			toasts.show('Starší heslo je zpátky.');
		} catch (error) {
			toasts.error(error, 'Heslo se nepodařilo vrátit');
		}
	}

	async function clear() {
		const agreed = await askConfirm({
			title: 'Vymazat dřívější hesla?',
			text: `U záznamu „${credential.title}“ zůstane jen současné heslo. Akci nelze vrátit.`,
			action: 'Vymazat',
			danger: true
		});
		if (!agreed) return;
		try {
			await vault.updateCredential(credential, { history: [] });
		} catch (error) {
			toasts.error(error, 'Dřívější hesla se nepodařilo vymazat');
		}
	}
</script>

<details class="group border-line border-b">
	<summary class="hover:bg-sunken flex min-h-12 items-center gap-2 px-4 font-semibold">
		<Icon name="chevron" class="text-muted size-4 transition-transform group-open:rotate-90" />
		Dřívější hesla ({history.length})
	</summary>
	<dl class="divide-line border-line divide-y border-t">
		{#each history as old, index (index)}
			<SecretField
				label={old.changedAt ? `Do ${formatDateTime(old.changedAt)}` : 'Datum neznámé'}
				what="dřívější heslo {index + 1}"
				value={old.password}
			>
				{#snippet extra()}
					<IconButton
						icon="undo"
						label="Vrátit dřívější heslo {index + 1}"
						onclick={() => restore(old)}
					/>
				{/snippet}
			</SecretField>
		{/each}
	</dl>
	<div class="px-4 pb-3">
		<Button variant="secondary" size="sm" onclick={clear}>Vymazat dřívější hesla</Button>
	</div>
</details>
