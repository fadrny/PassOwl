import { parseTotp, totpCode } from '../src/lib/crypto/totp.ts';
import {
	PASSWORD,
	type Page,
	addAuthenticator,
	addPasskey,
	addPassword,
	agree,
	card,
	expect,
	expectNoPlaintext,
	keepRecoveryCode,
	login,
	openSettings,
	recordRequests,
	register,
	reveal,
	run,
	test,
	unlock,
	usePasskeyButton
} from './helpers.ts';

/** Writes down every secret the authenticator gives to the page. */
async function recordSecrets(page: Page) {
	const secrets: string[] = [];
	await page.exposeFunction('recordSecret', (secret: string) => secrets.push(secret));
	await page.addInitScript(() => {
		const original = PublicKeyCredential.prototype.getClientExtensionResults;
		PublicKeyCredential.prototype.getClientExtensionResults = function () {
			const results = original.call(this);
			const first = results.prf?.results?.first as ArrayBuffer | undefined;
			if (first) {
				const text = btoa(String.fromCharCode(...new Uint8Array(first)));
				(window as unknown as { recordSecret: (secret: string) => void }).recordSecret(text);
			}
			return results;
		};
	});
	return secrets;
}

test('a passkey signs in and unlocks, its secret stays in the browser', async ({ page }) => {
	const user = `tomas-${run}`;
	const sent = recordRequests(page);
	const secrets = await recordSecrets(page);
	const device = await addAuthenticator(page);
	await register(page, user);
	await login(page, user);
	await addPassword(page, 'Banka', 'tajne-heslo');
	await openSettings(page, 'Zabezpečení');

	await test.step('add it and refuse a second one from the same device', async () => {
		const form = await addPasskey(page);
		await expect(form.getByRole('list', { name: 'Přístupové klíče' })).toContainText(
			'Otevírá trezor'
		);
		await addPasskey(page);
		await expect(form.getByText('přístupový klíč k vašemu účtu má')).toBeVisible();
	});

	await test.step('unlock after a reload', async () => {
		await page.goto('/dashboard/passwords');
		await usePasskeyButton(page);
		await expect(await reveal(page, 'Banka')).toContainText('tajne-heslo');
	});

	await test.step('sign in without typing a name', async () => {
		await page.evaluate(() => sessionStorage.clear());
		await page.goto('/login');
		await usePasskeyButton(page);
		await expect(page).toHaveURL(/\/dashboard$/);
		await expect(page.getByRole('heading', { name: `Vítejte, ${user}` })).toBeVisible();
	});

	await test.step('a removed passkey no longer works', async () => {
		await openSettings(page, 'Zabezpečení');
		const form = card(page, 'Odemykání otiskem');
		await form.getByRole('button', { name: 'Odebrat' }).click();
		await agree(page, 'Odebrat');
		await expect(form.getByRole('list')).toBeHidden();
		await page.reload();
		await usePasskeyButton(page);
		await expect(page.getByText('k žádnému účtu nepatří')).toBeVisible();
		await unlock(page);
		await expect(form).toBeVisible();
	});

	await test.step('a finger the device does not know', async () => {
		await page.reload();
		await device.verify(false);
		await usePasskeyButton(page);
		await expect(page.getByText('Ověření neproběhlo')).toBeVisible({ timeout: 30_000 });
	});

	expect(new Set(secrets).size).toBeGreaterThan(0);
	expectNoPlaintext(sent, [
		...secrets,
		...secrets.map((secret) => secret.replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', ''))
	]);
});

test('a device without a secret serves as the second step only', async ({ page }) => {
	const user = `ucho-${run}`;
	await addAuthenticator(page, false);
	await register(page, user);
	await login(page, user);
	await openSettings(page, 'Zabezpečení');
	const form = await addPasskey(page);
	await expect(page.getByText('Tento klíč trezor neotevře')).toBeVisible();
	await agree(page, 'Uložit jako druhý krok');
	await expect(form.getByText('Jen druhý krok')).toBeVisible();

	await card(page, 'Záchranný kód').getByLabel('Hlavní heslo').fill(PASSWORD);
	await page.getByRole('button', { name: 'Vytvořit záchranný kód' }).click();
	await keepRecoveryCode(page, 'Mám ho uložený');
	const step = card(page, 'Ověření druhým krokem');
	await step.getByRole('button', { name: 'Nastavit' }).click();
	const secret = (await page.getByTestId('two-factor-secret').innerText()).replaceAll(' ', '');
	await step.getByLabel('Kód z aplikace').fill(await totpCode(parseTotp(secret)!, Date.now()));
	await step.getByLabel('Hlavní heslo').fill(PASSWORD);
	await step.getByRole('button', { name: 'Zapnout' }).click();
	await expect(step.getByRole('button', { name: 'Vypnout' })).toBeVisible();

	await page.reload();
	await usePasskeyButton(page);
	await expect(page.getByText('trezor otevřít neumí')).toBeVisible();
	await unlock(page);
	await expect(page.getByLabel('Kód z ověřovací aplikace')).toBeVisible();
	await usePasskeyButton(page);
	await expect(step).toBeVisible();
	await page.reload();
	await unlock(page);
	await expect(step).toBeVisible();
});
