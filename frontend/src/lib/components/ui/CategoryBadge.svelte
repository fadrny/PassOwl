<script lang="ts">
	import { getSafeColor } from '#lib/config/category-colors.ts';

	let { name, color }: { name: string; color: string } = $props();
</script>

<span class="bg-sunken text-ink inline-flex max-w-40 items-center gap-1.5 px-2 py-0.5 text-sm">
	<span class="size-2.5 shrink-0" style="background-color: {getSafeColor(color)}"></span>
	<span class="truncate">{name}</span>
</span>
