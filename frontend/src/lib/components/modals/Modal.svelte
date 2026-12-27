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
	class="text-ink mt-auto w-full max-w-none overflow-visible bg-transparent max-sm:mb-0 sm:m-auto sm:p-4 {sizes[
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
		class="raised flex max-h-[92dvh] flex-col max-sm:border-x-0 max-sm:border-b-0 max-sm:after:hidden sm:max-h-[86dvh]"
	>
		<div class="border-ink flex items-center gap-3 border-b-2 py-1 pr-1 pl-5">
			<h2 id={titleId} class="font-display text-2xl font-bold">{title}</h2>
			<span class="stripes min-w-4 flex-1" aria-hidden="true"></span>
			<IconButton icon="close" label="Zavřít" onclick={onClose} />
		</div>
		<div class="overflow-y-auto overscroll-contain px-5 py-4">
			{@render children()}
		</div>
		{#if footer}
			<div class="border-ink border-t-2 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
				{@render footer()}
			</div>
		{/if}
	</div>
</dialog>
