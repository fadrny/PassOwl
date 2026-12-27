<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from './Icon.svelte';

	interface Props {
		kind?: 'info' | 'ok' | 'warning' | 'danger';
		role?: 'status' | 'alert';
		children: Snippet;
	}

	let { kind = 'info', role, children }: Props = $props();

	const KINDS = {
		info: { icon: 'info', classes: 'bg-sunken text-ink' },
		ok: { icon: 'check', classes: 'bg-ok-soft text-ok-ink' },
		warning: { icon: 'warning', classes: 'bg-warn-soft text-warn-ink' },
		danger: { icon: 'warning', classes: 'bg-danger-soft text-danger-ink' }
	} as const;
</script>

<div class="flex gap-3 border-l-4 border-current p-3 text-sm {KINDS[kind].classes}" {role}>
	<Icon name={KINDS[kind].icon} />
	<div class="min-w-0 flex-1 space-y-2">{@render children()}</div>
</div>
