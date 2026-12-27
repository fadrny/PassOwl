<script lang="ts">
	import Button from './Button.svelte';
	import Callout from './Callout.svelte';
	import Icon from './Icon.svelte';
	import { session } from '#lib/session.svelte.ts';
	import { type Toast, toasts } from '#lib/toast.svelte.ts';

	const locking = $derived(session.secondsToLock > 0);

	/** Otevřené dialogy leží v nejvyšší vrstvě. Nové zobrazení dostane hlášení nad ně. */
	function raise(element: HTMLElement) {
		if (!toasts.items.length && !locking) return;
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
	class="fixed inset-x-0 top-auto bottom-20 m-auto w-full max-w-md overflow-visible border-0 bg-transparent px-4 md:bottom-6"
>
	{#if locking}
		<div class="shadow-float rounded-lg">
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
			class="bg-ink text-ground shadow-float mt-2 flex items-center gap-3 rounded-lg py-1.5 pr-1.5 pl-4 text-sm"
			role={toast.kind === 'error' ? 'alert' : undefined}
		>
			{#if toast.kind === 'error'}<Icon name="warning" />{/if}
			<p class="flex-1 py-1.5">{toast.text}</p>
			{#if toast.action}
				<button
					type="button"
					class="min-h-11 rounded-md px-3 font-bold underline underline-offset-4"
					onclick={() => act(toast)}
				>
					{toast.action.label}
				</button>
			{/if}
			<button
				type="button"
				class="inline-flex size-11 items-center justify-center rounded-md"
				aria-label="Skrýt hlášení"
				onclick={() => toasts.dismiss(toast.id)}
			>
				<Icon name="close" class="size-4" />
			</button>
		</div>
	{/each}
</div>
