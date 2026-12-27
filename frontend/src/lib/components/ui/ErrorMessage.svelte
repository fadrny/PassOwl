<script lang="ts">
	import Callout from './Callout.svelte';

	let { message }: { message: string } = $props();
</script>

<Callout kind="danger" role="alert"><p class="font-medium">{message}</p></Callout>
