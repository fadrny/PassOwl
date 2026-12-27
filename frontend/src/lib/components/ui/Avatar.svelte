<script lang="ts">
	interface Props {
		username: string;
		url?: string | null;
		class?: string;
	}

	let { username, url, class: className = 'size-9 text-sm' }: Props = $props();
</script>

<!-- Iniciála se kreslí lokálně, aby se uživatelské jméno neposílalo třetí straně -->
{#if url}
	<img src={url} alt="" class="object-cover {className}" />
{:else}
	<span
		class="bg-accent text-on-accent flex shrink-0 items-center justify-center font-semibold {className}"
		aria-hidden="true"
	>
		{username.charAt(0).toUpperCase()}
	</span>
{/if}
