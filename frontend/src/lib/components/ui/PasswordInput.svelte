<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import Input from './Input.svelte';

	let { value = $bindable(), ...props }: Omit<ComponentProps<typeof Input>, 'type'> = $props();
	let shown = $state(false);
</script>

<div class="relative">
	<Input
		{...props}
		type={shown ? 'text' : 'password'}
		autocapitalize="off"
		spellcheck="false"
		bind:value
	/>
	<button
		type="button"
		class="absolute top-0 right-0 text-sm text-indigo-600 hover:text-indigo-500"
		aria-pressed={shown}
		onclick={() => (shown = !shown)}
	>
		{shown ? 'Skrýt heslo' : 'Zobrazit heslo'}
	</button>
</div>
