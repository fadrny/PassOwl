<script lang="ts" generics="T extends string">
	interface Props {
		label: string;
		filters: { value: T; label: string; color?: string }[];
		value: T;
		onChange: (value: T) => void;
	}

	let { label, filters, value, onChange }: Props = $props();
</script>

<!-- Na telefonu se řada posouvá do strany až k okraji obrazovky -->
<div
	class="-mx-4 flex [scrollbar-width:none] gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:flex-wrap sm:px-0"
	role="group"
	aria-label={label}
>
	{#each filters as filter (filter.value)}
		{const active = $derived(filter.value === value)}
		<button
			type="button"
			class="border-ink inline-flex min-h-9 shrink-0 items-center gap-2 border-2 px-3.5 text-sm font-semibold transition-colors pointer-coarse:min-h-11 {active
				? 'bg-accent text-on-accent'
				: 'bg-surface text-ink hover:bg-gold hover:text-on-gold'}"
			aria-pressed={active}
			onclick={() => onChange(filter.value)}
		>
			{#if filter.color}
				<span
					class="size-2.5 {active ? 'ring-on-accent ring-2' : ''}"
					style="background-color: {filter.color}"
				></span>
			{/if}
			<span class="max-w-48 truncate">{filter.label}</span>
		</button>
	{/each}
</div>
