<script lang="ts">
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import Icon from './Icon.svelte';
	import type { IconName } from './icons.ts';

	interface Props extends HTMLButtonAttributes {
		icon: IconName;
		label: string;
		filled?: boolean;
		tone?: string;
	}

	let { icon, label, filled = false, tone = 'text-muted', ...rest }: Props = $props();
</script>

<button
	type="button"
	{...rest}
	class="hover:bg-sunken hover:text-ink inline-flex size-11 shrink-0 items-center justify-center rounded-lg transition-colors disabled:opacity-50 {tone}"
	aria-label={label}
	title={label}
>
	<Icon name={icon} {filled} />
</button>
