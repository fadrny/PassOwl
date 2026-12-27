<script lang="ts">
	import { formatDate } from '#lib/utils/format.ts';
	import type { Note } from '#lib/vault.svelte.ts';

	let { note, onEdit }: { note: Note; onEdit: (note: Note) => void } = $props();

	const PREVIEW = 240;
	const preview = $derived(
		note.content.length > PREVIEW ? `${note.content.slice(0, PREVIEW)}…` : note.content
	);
</script>

<li class="mb-4 break-inside-avoid">
	<button
		type="button"
		class="card hover:shadow-float w-full p-4 text-left transition-shadow"
		onclick={() => onEdit(note)}
	>
		<span class="line-clamp-2 text-lg leading-tight font-semibold">{note.title}</span>
		{#if preview}
			<span class="text-muted mt-2 block text-sm wrap-break-word whitespace-pre-wrap">
				{preview}
			</span>
		{/if}
		<span class="text-muted mt-3 block text-sm">Upraveno {formatDate(note.updatedAt)}</span>
	</button>
</li>
