<script lang="ts">
	let { code, testid = 'contact-code' }: { code: string; testid?: string } = $props();
</script>

<p class="font-mono text-base tracking-wide" data-testid={testid}>{code}</p>
