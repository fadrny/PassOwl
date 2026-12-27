<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from './Icon.svelte';
	import type { IconName } from './icons.ts';

	interface Props {
		type?: 'button' | 'submit' | 'reset';
		variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
		size?: 'sm' | 'md' | 'lg';
		icon?: IconName;
		/** S adresou se vykreslí odkaz. */
		href?: string;
		/** Id formuláře, když tlačítko leží mimo něj. */
		form?: string;
		disabled?: boolean;
		loading?: boolean;
		full?: boolean;
		onclick?: () => void;
		children: Snippet;
	}

	let {
		type = 'button',
		variant = 'primary',
		size = 'md',
		icon,
		href,
		form,
		disabled = false,
		loading = false,
		full = false,
		onclick,
		children
	}: Props = $props();

	const variants = {
		primary: 'bg-accent text-white hover:bg-accent-hover',
		secondary: 'bg-surface text-ink ring-1 ring-inset ring-line hover:bg-sunken',
		danger: 'bg-danger text-white hover:bg-danger-hover',
		ghost: 'text-ink hover:bg-sunken'
	};
	const sizes = {
		sm: 'min-h-9 pointer-coarse:min-h-11 px-3 text-sm',
		md: 'min-h-11 px-4 text-base',
		lg: 'min-h-12 px-5 text-base'
	};
	const classes = $derived(
		`inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-55 ${variants[variant]} ${sizes[size]} ${full ? 'w-full' : ''}`
	);
</script>

{#snippet content()}
	{#if loading}
		<Icon name="refresh" class="size-5 animate-spin" />
	{:else if icon}
		<Icon name={icon} class="size-5" />
	{/if}
	{@render children()}
{/snippet}

{#if href}
	<a {href} class={classes} {onclick}>{@render content()}</a>
{:else}
	<button {type} {form} class={classes} disabled={disabled || loading} {onclick}>
		{@render content()}
	</button>
{/if}
