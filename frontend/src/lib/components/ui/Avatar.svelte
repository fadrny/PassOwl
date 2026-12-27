<script lang="ts">
	interface Props {
		username: string;
		url?: string | null;
	}

	let { username, url }: Props = $props();
</script>

<!-- Iniciála se kreslí lokálně, aby se uživatelské jméno neposílalo třetí straně -->
{#if url}
	<img src={url} alt="Profilový obrázek" class="h-8 w-8 rounded-full object-cover" />
{:else}
	<span
		class="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-500 text-sm font-semibold text-white"
		aria-hidden="true"
	>
		{username.charAt(0).toUpperCase()}
	</span>
{/if}
