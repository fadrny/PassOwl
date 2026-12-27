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
		primary:
			'border-ink bg-accent text-on-accent hover:not-disabled:bg-gold hover:not-disabled:text-on-gold',
		secondary:
			'border-ink bg-surface text-ink hover:not-disabled:bg-gold hover:not-disabled:text-on-gold',
		danger: 'border-danger bg-danger text-white hover:not-disabled:bg-danger-hover',
		ghost: 'border-transparent text-ink hover:bg-sunken'
	};
	const sizes = {
		sm: 'min-h-9 pointer-coarse:min-h-11 px-3 text-sm',
		md: 'min-h-11 px-4 text-base',
		lg: 'min-h-12 px-5 text-base'
	};
	const classes = $derived(
		`inline-flex items-center justify-center gap-2 border-2 font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-55 ${variants[variant]} ${sizes[size]} ${full ? 'w-full' : ''}`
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
	<button
		{type}
		{form}
		class={classes}
		disabled={disabled || loading}
		aria-busy={loading || undefined}
		{onclick}
	>
		{@render content()}
	</button>
{/if}
