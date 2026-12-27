<script lang="ts">
	import MdLink from 'svelte-icons/md/MdLink.svelte';
	import { openSafeUrl, toSafeUrl } from '#lib/utils/safe-url.ts';

	let { title, url }: { title: string; url: string } = $props();
</script>

<div class="flex items-center gap-1">
	{#if toSafeUrl(url)}
		<button
			type="button"
			onclick={() => openSafeUrl(url)}
			class="cursor-pointer text-sm font-medium text-blue-600 hover:text-blue-800"
			title="Otevřít URL"
		>
			{title}
		</button>
		<div class="icon-sm-lblue"><MdLink /></div>
	{:else}
		<span class="text-sm font-medium text-gray-900">{title}</span>
	{/if}
</div>
{#if url}
	<div class="max-w-xs truncate text-sm text-gray-500">{url}</div>
{/if}
