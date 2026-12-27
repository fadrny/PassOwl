<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import IconButton from './IconButton.svelte';
	import Input from './Input.svelte';

	interface Props extends Omit<ComponentProps<typeof Input>, 'type' | 'actions'> {
		shown?: boolean;
	}

	let { value = $bindable(), shown = $bindable(false), ...props }: Props = $props();
</script>

<Input
	{...props}
	type={shown ? 'text' : 'password'}
	class={shown ? 'font-mono' : ''}
	autocapitalize="off"
	autocorrect="off"
	spellcheck="false"
	bind:value
>
	{#snippet actions()}
		<IconButton
			icon={shown ? 'eyeOff' : 'eye'}
			label={shown ? 'Skrýt heslo' : 'Zobrazit heslo'}
			aria-pressed={shown}
			onclick={() => (shown = !shown)}
		/>
	{/snippet}
</Input>
