<script lang="ts">
	import Icon from '../ui/Icon.svelte';
	import { session } from '#lib/session.svelte.ts';

	let { onChoose = () => {} }: { onChoose?: () => void } = $props();

	const item = 'flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left hover:bg-sunken';
</script>

<!-- Stejné volby má nabídka u jména na počítači i okno Více na telefonu -->
<a href="/dashboard/settings/account" class={item} onclick={onChoose}>
	<Icon name="image" class="text-muted size-5" /> Účet a obrázek
</a>
<a href="/dashboard/trash" class={item} onclick={onChoose}>
	<Icon name="trash" class="text-muted size-5" /> Koš
</a>
{#if session.isAdmin}
	<a href="/dashboard/admin/logs" class={item} onclick={onChoose}>
		<Icon name="note" class="text-muted size-5" /> Záznam událostí
	</a>
{/if}
<button type="button" class={item} onclick={() => session.lock()}>
	<Icon name="lock" class="text-muted size-5" /> Zamknout
</button>
<!-- Na přihlášení přesměruje layout -->
<button type="button" class="{item} text-danger-ink" onclick={() => session.logout()}>
	<Icon name="logout" /> Odhlásit se
</button>
