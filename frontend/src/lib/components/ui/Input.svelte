<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLInputAttributes } from 'svelte/elements';

	interface Props extends HTMLInputAttributes {
		type?: 'text' | 'password' | 'email' | 'url';
		id: string;
		label: string;
		value: string;
		hint?: string;
		/** Tlačítka uvnitř pole vpravo. */
		actions?: Snippet;
	}

	let {
		type = 'text',
		id,
		label,
		value = $bindable(),
		hint,
		actions,
		class: className = '',
		...inputProps
	}: Props = $props();
</script>

<div>
	<label for={id} class="block text-sm font-semibold">{label}</label>
	<div class="relative mt-1.5">
		<input
			{...inputProps}
			{type}
			{id}
			bind:value
			class="field {actions ? 'pr-12' : ''} {className}"
			aria-describedby={hint ? `${id}-hint` : undefined}
		/>
		{#if actions}
			<div class="absolute inset-y-0 right-0 flex items-center">{@render actions()}</div>
		{/if}
	</div>
	{#if hint}
		<p id="{id}-hint" class="text-muted mt-1.5 text-sm">{hint}</p>
	{/if}
</div>
