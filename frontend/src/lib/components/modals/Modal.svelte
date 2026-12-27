<script lang="ts">
	import type { Snippet } from 'svelte';
	import IconButton from '../ui/IconButton.svelte';

	interface Props {
		onClose: () => void;
		title: string;
		size?: 'sm' | 'md' | 'lg';
		closeOnBackdrop?: boolean;
		children: Snippet;
		footer?: Snippet;
	}

	let { onClose, title, size = 'md', closeOnBackdrop = true, children, footer }: Props = $props();

	const titleId = $props.id();
	const sizes = { sm: 'sm:max-w-sm', md: 'sm:max-w-lg', lg: 'sm:max-w-2xl' };

	let pressedBackdrop = false;

	/** Nativní dialog drží fokus uvnitř a zbytek stránky znepřístupní. */
	function showModal(dialog: HTMLDialogElement) {
		dialog.showModal();
		return () => dialog.close();
	}

	function handleClick(event: MouseEvent) {
		// Tah myší z formuláře ven (označení textu) okno nezavře
		if (closeOnBackdrop && pressedBackdrop && event.target === event.currentTarget) onClose();
	}
</script>

<!-- Klávesnice zavírá dialog přes událost cancel. Na telefonu okno vyjíždí ode dna. -->
<dialog
	{@attach showModal}
	class="text-ink mt-auto w-full max-w-none overflow-visible bg-transparent backdrop:bg-[#0b0a1c]/50 max-sm:mb-0 sm:m-auto sm:p-4 {sizes[
		size
	]}"
	aria-labelledby={titleId}
	oncancel={(event) => {
		event.preventDefault();
		onClose();
	}}
	onpointerdown={(event) => (pressedBackdrop = event.target === event.currentTarget)}
	onclick={handleClick}
>
	<div
		class="bg-surface shadow-float ring-line flex max-h-[92dvh] flex-col rounded-t-2xl ring-1 sm:max-h-[86dvh] sm:rounded-2xl"
	>
		<div class="border-line flex items-center justify-between gap-3 border-b py-2 pr-2 pl-5">
			<h2 id={titleId} class="text-lg font-bold">{title}</h2>
			<IconButton icon="close" label="Zavřít" onclick={onClose} />
		</div>
		<div class="overflow-y-auto overscroll-contain px-5 py-4">
			{@render children()}
		</div>
		{#if footer}
			<div class="border-line border-t px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
				{@render footer()}
			</div>
		{/if}
	</div>
</dialog>
