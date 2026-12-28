<script lang="ts">
	import { onMount } from 'svelte';
	import Button from '../ui/Button.svelte';
	import ErrorMessage from '../ui/ErrorMessage.svelte';
	import { passkeysSupported } from '#lib/passkey.ts';
	import { errorMessage } from '#lib/utils/errors.ts';

	interface Props {
		primary?: boolean;
		onUse: () => Promise<unknown>;
	}

	let { primary = false, onUse }: Props = $props();

	// Umí to skoro každý prohlížeč. Tlačítko je proto na stránce hned a formulář pod rukou neuskočí.
	let supported = $state(true);
	let busy = $state(false);
	let error = $state('');

	onMount(() => {
		supported = passkeysSupported();
	});

	async function use() {
		busy = true;
		error = '';
		try {
			await onUse();
		} catch (err) {
			error = errorMessage(err, 'Přístupový klíč nefunguje. Přihlaste se hlavním heslem.');
		} finally {
			busy = false;
		}
	}
</script>

{#if supported}
	<div class="space-y-3">
		<Button
			variant={primary ? 'primary' : 'secondary'}
			size="lg"
			icon="fingerprint"
			full
			loading={busy}
			onclick={use}
		>
			Otisk, obličej nebo PIN
		</Button>
		{#if error}
			<ErrorMessage message={error} />
		{/if}
	</div>
{/if}
