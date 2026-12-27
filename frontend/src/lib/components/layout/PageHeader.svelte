<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';

	interface Props {
		title: string;
		description?: string;
		buttonText?: string;
		onButtonClick?: () => void;
	}

	let { title, description, buttonText, onButtonClick }: Props = $props();
</script>

<div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
	<div>
		<h1 class="font-display text-4xl font-bold">{title}</h1>
		{#if description}
			<p class="text-muted mt-1 max-w-prose">{description}</p>
		{/if}
	</div>
	{#if buttonText}
		<Button icon="plus" onclick={onButtonClick}>{buttonText}</Button>
	{/if}
</div>
