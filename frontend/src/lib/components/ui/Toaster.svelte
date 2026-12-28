<script lang="ts">
	import Button from './Button.svelte';
	import Callout from './Callout.svelte';
	import Icon from './Icon.svelte';
	import ServerStatus from './ServerStatus.svelte';
	import { page } from '$app/state';
	import { backend } from '#lib/backend.svelte.ts';
	import { session } from '#lib/session.svelte.ts';
	import { type Toast, toasts } from '#lib/toast.svelte.ts';

	const locking = $derived(session.secondsToLock > 0);
	// Na úvodní stránce se server budí potichu, nic se tam po něm nechce
	const waiting = $derived(backend.status !== 'ready' && page.url.pathname !== '/');

	// U dveří leží hlášení na obraze, aby nezakrylo formulář. V trezoru je dole na telefonu nabídka.
	const atDoor = $derived(session.status !== 'unlocked' && page.url.pathname !== '/');

	/** Otevřené dialogy leží v nejvyšší vrstvě. Nové zobrazení dostane hlášení nad ně. */
	function raise(element: HTMLElement) {
		if (!toasts.items.length && !locking && !waiting) return;
		element.showPopover();
		return () => element.hidePopover();
	}

	async function act(toast: Toast) {
		toasts.dismiss(toast.id);
		try {
			await toast.action?.run();
		} catch (error) {
			toasts.error(error, 'Akce se nezdařila');
		}
	}
</script>

<div
	{@attach raise}
	popover="manual"
	aria-live="polite"
	class="text-ink fixed inset-x-0 top-auto m-auto w-full max-w-md overflow-visible border-0 bg-transparent px-4 {atDoor
		? 'bottom-4 lg:bottom-12 lg:ml-0'
		: 'bottom-20 md:bottom-6'}"
>
	{#if waiting}
		<ServerStatus />
	{/if}
	{#if locking}
		<div class="raised">
			<Callout kind="warning" role="alert">
				<p>
					Pro nečinnost se trezor zamkne za {session.secondsToLock} s. Neuložené změny se ztratí.
				</p>
				<Button size="sm">Pokračovat v práci</Button>
			</Callout>
		</div>
	{/if}
	{#each toasts.items as toast (toast.id)}
		<div
			class="raised bg-ink! text-ground mt-3 flex items-center gap-3 py-1.5 pr-1.5 pl-4 text-sm"
			role={toast.kind === 'error' ? 'alert' : undefined}
		>
			{#if toast.kind === 'error'}<Icon name="warning" />{/if}
			<p class="flex-1 py-1.5">{toast.text}</p>
			{#if toast.action}
				<button
					type="button"
					class="min-h-11 px-3 font-bold underline underline-offset-4"
					onclick={() => act(toast)}
				>
					{toast.action.label}
				</button>
			{/if}
			<button
				type="button"
				class="inline-flex size-11 items-center justify-center"
				aria-label="Skrýt hlášení"
				onclick={() => toasts.dismiss(toast.id)}
			>
				<Icon name="close" class="size-4" />
			</button>
		</div>
	{/each}
</div>
