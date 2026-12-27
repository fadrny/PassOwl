<script lang="ts">
	import { secondsLeft, totpCode, type TotpKey } from '#lib/crypto/totp.ts';

	let { totp }: { totp: TotpKey } = $props();

	const RING = 2 * Math.PI * 10;

	let now = $state(Date.now());
	let code = $state('');

	const left = $derived(secondsLeft(totp, now));
	const step = $derived(Math.floor(now / 1000 / totp.period));

	$effect(() => {
		const timer = setInterval(() => (now = Date.now()), 500);
		return () => clearInterval(timer);
	});

	$effect(() => {
		let current = true;
		totpCode(totp, step * totp.period * 1000).then((next) => {
			if (current) code = next;
		});
		return () => (current = false);
	});

	// Kód rozdělený na poloviny se lépe opisuje
	const half = $derived(Math.ceil(code.length / 2));
</script>

<span class="inline-flex items-center gap-3">
	<span class="font-mono text-xl font-semibold" data-testid="totp-code">
		{code.slice(0, half)}
		{code.slice(half)}
	</span>
	<span
		class="inline-flex items-center gap-1 text-sm {left <= 5 ? 'text-danger-ink' : 'text-muted'}"
	>
		<svg viewBox="0 0 24 24" class="size-6 -rotate-90" fill="none" aria-hidden="true">
			<circle cx="12" cy="12" r="10" class="stroke-line" stroke-width="3" />
			<circle
				cx="12"
				cy="12"
				r="10"
				stroke="currentColor"
				stroke-width="3"
				stroke-dasharray={RING}
				stroke-dashoffset={RING * (1 - left / totp.period)}
			/>
		</svg>
		<span class="w-8 tabular-nums">{left} s</span>
	</span>
</span>
