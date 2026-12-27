<script lang="ts">
	let { rows = 6, label }: { rows?: number; label: string } = $props();
</script>

<div class="card divide-line divide-y" role="status">
	<span class="sr-only">{label}</span>
	{#each { length: rows }, index (index)}
		<div class="flex animate-pulse items-center gap-3 p-4" aria-hidden="true">
			<div class="bg-sunken size-10 rounded-lg"></div>
			<div class="flex-1 space-y-2">
				<div class="bg-sunken h-3 w-1/3 rounded"></div>
				<div class="bg-sunken h-3 w-1/2 rounded"></div>
			</div>
		</div>
	{/each}
</div>
