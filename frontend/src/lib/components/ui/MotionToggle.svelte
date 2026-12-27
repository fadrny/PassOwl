<script lang="ts">
	import Icon from './Icon.svelte';
	import { preferences } from '#lib/preferences.svelte.ts';

	let { class: className = '' }: { class?: string } = $props();
</script>

<!-- Komu pohyb vadí, ten ho má jedním kliknutím zastavený. S omezeným pohybem v systému se nic nehýbe. -->
<button
	type="button"
	class="grid size-8 shrink-0 place-items-center motion-reduce:hidden pointer-coarse:size-11 {className}"
	aria-label={preferences.motion ? 'Zastavit pohyb obrazu' : 'Rozhýbat obraz'}
	title={preferences.motion ? 'Zastavit pohyb obrazu' : 'Rozhýbat obraz'}
	onclick={() => preferences.setMotion(!preferences.motion)}
>
	<Icon name={preferences.motion ? 'pause' : 'play'} class="size-4" />
</button>
