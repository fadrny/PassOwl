<script lang="ts">
	import Button from './Button.svelte';

	interface Props {
		page: number;
		totalPages: number;
		onChange: (page: number) => void;
	}

	let { page, totalPages, onChange }: Props = $props();
</script>

{#if totalPages > 1}
	<nav
		class="flex items-center justify-between border-t border-gray-200 bg-white px-6 py-3"
		aria-label="Stránkování"
	>
		<Button variant="secondary" onclick={() => onChange(page - 1)} disabled={page <= 1}>
			Předchozí
		</Button>
		<p class="text-sm text-gray-700">
			Stránka <span class="font-medium">{page}</span> z
			<span class="font-medium">{totalPages}</span>
		</p>
		<Button variant="secondary" onclick={() => onChange(page + 1)} disabled={page >= totalPages}>
			Další
		</Button>
	</nav>
{/if}
