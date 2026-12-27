<script lang="ts">
	import Button from './Button.svelte';
	import ErrorMessage from './ErrorMessage.svelte';
	import Input from './Input.svelte';
	import TotpCode from './TotpCode.svelte';
	import { parseTotp } from '#lib/crypto/totp.ts';
	import { AppError, errorMessage } from '#lib/utils/errors.ts';
	import { readQr } from '#lib/utils/read-qr.ts';

	let { value = $bindable() }: { value: string } = $props();

	let picker: HTMLInputElement;
	let busy = $state(false);
	let error = $state('');

	const totp = $derived(parseTotp(value));

	async function read(file: Blob) {
		busy = true;
		error = '';
		try {
			const text = await readQr(file);
			if (text.startsWith('otpauth-migration:')) {
				throw new AppError(
					'Toto je hromadný export z Google Authenticatoru. Načtěte QR kód, který ukazuje samotný web.'
				);
			}
			if (!parseTotp(text)) {
				throw new AppError('QR kód neobsahuje klíč pro ověřovací kódy');
			}
			value = text;
		} catch (err) {
			error = errorMessage(err, 'QR kód se nepodařilo přečíst');
		} finally {
			busy = false;
		}
	}

	function paste(event: ClipboardEvent) {
		const image = [...(event.clipboardData?.files ?? [])].find((file) =>
			file.type.startsWith('image/')
		);
		if (!image) return;
		event.preventDefault();
		read(image);
	}
</script>

<div class="bg-sunken space-y-3 rounded-lg p-3">
	<Input
		id="credential-totp"
		label="Klíč pro ověřovací kódy"
		hint="Web ho ukáže při zapínání dvoufázového ověření. Vložte sem text klíče nebo snímek QR kódu."
		class="font-mono"
		autocapitalize="off"
		autocomplete="off"
		spellcheck="false"
		maxlength={2000}
		bind:value
		onpaste={paste}
		oninput={() => (error = '')}
	/>
	<Button variant="secondary" size="sm" icon="image" loading={busy} onclick={() => picker.click()}>
		Načíst QR kód z obrázku
	</Button>
	<input
		bind:this={picker}
		type="file"
		accept="image/*"
		class="hidden"
		aria-label="Obrázek s QR kódem"
		onchange={() => {
			const file = picker.files?.[0];
			picker.value = '';
			if (file) read(file);
		}}
	/>
	{#if error}
		<ErrorMessage message={error} />
	{:else if totp}
		<div>
			<p class="text-muted text-sm">Současný kód. Opište ho na web, tím ověříte, že klíč sedí.</p>
			<TotpCode {totp} />
		</div>
		<p class="text-muted text-sm">
			Heslo i kód budete mít na jednom místě. Je to pohodlné, ale u e-mailu a banky je bezpečnější
			nechat kódy v aplikaci na telefonu.
		</p>
	{:else if value.trim()}
		<p class="text-warn-ink text-sm">Tohle zatím není platný klíč.</p>
	{/if}
</div>
