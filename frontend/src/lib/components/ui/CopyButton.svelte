<script lang="ts">
	import { onDestroy } from 'svelte';
	import IconButton from './IconButton.svelte';
	import type { IconName } from './icons.ts';
	import { toasts } from '#lib/toast.svelte.ts';
	import { copyText } from '#lib/utils/clipboard.ts';

	interface Props {
		label: string;
		value: string | (() => Promise<string>);
		icon?: IconName;
		/** Tajná hodnota se ze schránky po 30 sekundách smaže. */
		secret?: boolean;
	}

	let { label, value, icon = 'copy', secret = false }: Props = $props();

	let copied = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;

	async function copy() {
		try {
			await copyText(typeof value === 'string' ? value : await value(), secret);
			copied = true;
			clearTimeout(timer);
			timer = setTimeout(() => (copied = false), 2000);
			if (secret) toasts.show('Zkopírováno. Za 30 sekund se schránka vymaže.');
		} catch (error) {
			toasts.error(error, 'Nepodařilo se zkopírovat do schránky');
		}
	}

	onDestroy(() => clearTimeout(timer));
</script>

<IconButton
	icon={copied ? 'check' : icon}
	tone={copied ? 'text-ok-ink' : 'text-muted'}
	{label}
	onclick={copy}
/>
<span class="sr-only" role="status">{copied ? 'Zkopírováno' : ''}</span>
