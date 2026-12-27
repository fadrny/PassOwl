<script lang="ts">
	import type { HTMLInputAttributes } from 'svelte/elements';

	interface Props extends HTMLInputAttributes {
		type?: 'text' | 'password' | 'email' | 'url';
		name?: string;
		id?: string;
		label?: string;
		value: string;
		error?: string;
	}

	let {
		type = 'text',
		name,
		id,
		label,
		value = $bindable(),
		error,
		...inputProps
	}: Props = $props();

	const baseInputClasses =
		'block w-full rounded-md bg-white px-3 py-1.5 text-base text-gray-900 outline-1 -outline-offset-1 placeholder:text-gray-400 focus:outline-2 focus:-outline-offset-2 sm:text-sm';
	const inputClasses = $derived(
		error
			? `${baseInputClasses} outline-red-300 focus:outline-red-600`
			: `${baseInputClasses} outline-gray-300 focus:outline-indigo-600`
	);
</script>

<div>
	<label for={id} class="block text-sm font-medium text-gray-900">
		{label}
	</label>
	<div class="mt-2">
		<input {...inputProps} {type} {name} {id} bind:value class={inputClasses} />
	</div>
	{#if error}
		<p class="mt-1 text-sm text-red-600">{error}</p>
	{/if}
</div>
