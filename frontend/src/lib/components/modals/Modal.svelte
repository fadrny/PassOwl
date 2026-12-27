<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		open: boolean;
		onClose: () => void;
		title?: string;
		size?: 'sm' | 'md' | 'lg' | 'xl';
		closeOnBackdrop?: boolean;
		closeOnEscape?: boolean;
		showCloseButton?: boolean;
		children: Snippet;
		footer?: Snippet;
	}

	let {
		open,
		onClose,
		title,
		size = 'md',
		closeOnBackdrop = true,
		closeOnEscape = true,
		showCloseButton = true,
		children,
		footer
	}: Props = $props();

	const titleId = $props.id();

	const sizeClasses = {
		sm: 'max-w-sm',
		md: 'max-w-md',
		lg: 'max-w-lg',
		xl: 'max-w-xl'
	};

	let pressedBackdrop = false;

	/** Nativní dialog drží fokus uvnitř a zbytek stránky znepřístupní. */
	function showModal(dialog: HTMLDialogElement) {
		dialog.showModal();
		return () => dialog.close();
	}

	function handleCancel(event: Event) {
		event.preventDefault();
		if (closeOnEscape) onClose();
	}

	function handleClick(event: MouseEvent) {
		// Tah myší z formuláře ven (označení textu) okno nezavře
		if (closeOnBackdrop && pressedBackdrop && event.target === event.currentTarget) onClose();
	}
</script>

{#if open}
	<!-- Klávesnice zavírá dialog přes událost cancel -->
	<dialog
		{@attach showModal}
		class="m-auto w-full bg-transparent p-4 backdrop:bg-gray-900/20 backdrop:backdrop-blur {sizeClasses[
			size
		]}"
		aria-labelledby={title ? titleId : undefined}
		oncancel={handleCancel}
		onpointerdown={(event) => (pressedBackdrop = event.target === event.currentTarget)}
		onclick={handleClick}
	>
		<div class="rounded-lg bg-white shadow-xl">
			<!-- Header -->
			{#if title || showCloseButton}
				<div class="border-b border-gray-200 px-6 py-4">
					<div class="flex items-center justify-between">
						{#if title}
							<h2 id={titleId} class="text-lg font-semibold text-gray-900">
								{title}
							</h2>
						{/if}
						{#if showCloseButton}
							<button
								type="button"
								class="text-gray-400 hover:text-gray-600 focus:text-gray-600 focus:outline-none"
								onclick={onClose}
								aria-label="Zavřít"
							>
								<svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
									<path
										stroke-linecap="round"
										stroke-linejoin="round"
										stroke-width="2"
										d="M6 18L18 6M6 6l12 12"
									/>
								</svg>
							</button>
						{/if}
					</div>
				</div>
			{/if}

			<!-- Body -->
			<div class="px-6 py-4">
				{@render children()}
			</div>

			<!-- Footer (optional) -->
			{#if footer}
				<div class="border-t border-gray-200 px-6 py-4">
					{@render footer()}
				</div>
			{/if}
		</div>
	</dialog>
{/if}
