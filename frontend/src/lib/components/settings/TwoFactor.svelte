<script lang="ts">
	import Button from '../ui/Button.svelte';
	import CopyButton from '../ui/CopyButton.svelte';
	import Input from '../ui/Input.svelte';
	import PasswordInput from '../ui/PasswordInput.svelte';
	import QrCode from '../ui/QrCode.svelte';
	import SettingsCard from './SettingsCard.svelte';
	import SettingsForm from './SettingsForm.svelte';
	import { randomBytes } from '#lib/crypto/encoding.ts';
	import { toBase32 } from '#lib/crypto/totp.ts';
	import { session } from '#lib/session.svelte.ts';

	const TITLE = 'Ověření druhým krokem';
	const SECRET_BYTES = 20;

	let secret = $state('');
	let code = $state('');
	let password = $state('');

	const uri = $derived(
		`otpauth://totp/${encodeURIComponent(`PassOwl:${session.username}`)}?secret=${secret}&issuer=PassOwl`
	);

	async function enable() {
		await session.enableTwoFactor(password, secret, code);
		secret = code = password = '';
	}

	async function disable() {
		await session.disableTwoFactor(password);
		password = '';
	}
</script>

{#if session.user?.two_factor}
	<SettingsForm
		title={TITLE}
		description="Zapnuto. Na novém zařízení je kromě hlavního hesla potřeba i kód z telefonu."
		submitText="Vypnout"
		danger
		onSubmit={disable}
	>
		<PasswordInput
			id="two-factor-password"
			label="Hlavní heslo"
			autocomplete="current-password"
			required
			bind:value={password}
		/>
	</SettingsForm>
{:else if !session.user?.recovery_created_at}
	<SettingsCard
		title={TITLE}
		description="Kdo uhodne vaše heslo, bez kódu z telefonu se stejně nepřihlásí. Nejdřív si vytvořte záchranný kód, ať o trezor nepřijdete, když telefon ztratíte."
	/>
{:else if !secret}
	<SettingsCard
		title={TITLE}
		description="Kdo uhodne vaše heslo, bez kódu z telefonu se stejně nepřihlásí. Stačí libovolná ověřovací aplikace, třeba Google Authenticator, Aegis nebo Microsoft Authenticator."
	>
		<Button onclick={() => (secret = toBase32(randomBytes(SECRET_BYTES)))}>Nastavit</Button>
	</SettingsCard>
{:else}
	<SettingsForm
		title={TITLE}
		description="Načtěte QR kód ověřovací aplikací v telefonu a opište, co ukáže. Neukládejte ho do PassOwlu, zamkli byste si klíč dovnitř."
		submitText="Zapnout"
		onSubmit={enable}
	>
		<QrCode text={uri} label="QR kód pro ověřovací aplikaci" />
		<div>
			<p class="text-muted text-sm">Nejde načíst? Opište do aplikace tento klíč:</p>
			<p class="flex items-center gap-1">
				<span class="font-mono" data-testid="two-factor-secret">
					{secret.match(/.{4}/g)!.join(' ')}
				</span>
				<CopyButton label="Kopírovat klíč" value={secret} secret />
			</p>
		</div>
		<Input
			id="two-factor-code"
			label="Kód z aplikace"
			class="max-w-40 font-mono"
			inputmode="numeric"
			autocomplete="one-time-code"
			placeholder="000000"
			maxlength={7}
			required
			bind:value={code}
		/>
		<PasswordInput
			id="two-factor-password"
			label="Hlavní heslo"
			autocomplete="current-password"
			required
			bind:value={password}
		/>
	</SettingsForm>
{/if}
