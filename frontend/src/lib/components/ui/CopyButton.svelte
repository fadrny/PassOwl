<script lang="ts">
	import { onDestroy } from 'svelte';
	import { copyText } from '#lib/utils/clipboard.ts';
	import { errorMessage } from '#lib/utils/errors.ts';

	interface Props {
		label: string;
		value: string | (() => Promise<string>);
		/** Tajná hodnota se ze schránky po 30 sekundách smaže. */
		secret?: boolean;
	}

	let { label, value, secret = false }: Props = $props();

	let copied = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;

	async function copy() {
		try {
			await copyText(typeof value === 'string' ? value : await value(), secret);
			copied = true;
			clearTimeout(timer);
			timer = setTimeout(() => (copied = false), 2000);
		} catch (error) {
			alert(errorMessage(error, 'Nepodařilo se zkopírovat do schránky'));
		}
	}

	onDestroy(() => clearTimeout(timer));
</script>

<button
	type="button"
	onclick={copy}
	class={copied ? 'text-green-600' : 'text-gray-400 hover:text-gray-600'}
	title={copied ? 'Zkopírováno' : label}
	aria-label={label}
>
	<svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
		<path
			stroke-linecap="round"
			stroke-linejoin="round"
			stroke-width="2"
			d={copied
				? 'M5 13l4 4L19 7'
				: 'M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z'}
		/>
	</svg>
</button>
<span class="sr-only" role="status">{copied ? 'Zkopírováno' : ''}</span>
