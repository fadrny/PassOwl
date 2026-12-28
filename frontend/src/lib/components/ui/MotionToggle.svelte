<script lang="ts">
	import Icon from './Icon.svelte';
	import { preferences } from '#lib/preferences.svelte.ts';

	let { class: className = '' }: { class?: string } = $props();
</script>

<!--
	S omezeným pohybem v systému obraz stojí, ale rozhýbat jde vždycky. Volba se pamatuje.
	Podobu vybírá CSS podle static/theme.js, protože server neví, jestli se obraz bude hýbat.
-->
<button
	type="button"
	class="flex h-8 min-w-8 shrink-0 items-center justify-center pointer-coarse:h-11 pointer-coarse:min-w-11 {className}"
	onclick={() => preferences.setMotion(preferences.moving ? 'off' : 'on')}
>
	<span class="still:hidden">
		<Icon name="pause" class="size-4" />
		<span class="sr-only">Zastavit pohyb obrazu</span>
	</span>
	<span class="still:flex hidden items-center gap-2 text-sm font-semibold">
		<Icon name="play" class="size-4" />
		Rozhýbat obraz
	</span>
</button>
