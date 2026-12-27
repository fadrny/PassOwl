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
	<img src={url} alt="" class="rounded-full object-cover {className}" />
{:else}
	<span
		class="bg-accent flex shrink-0 items-center justify-center rounded-full font-semibold text-white {className}"
		aria-hidden="true"
	>
		{username.charAt(0).toUpperCase()}
	</span>
{/if}
