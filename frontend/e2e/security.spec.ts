import { parseTotp, totpCode } from '../src/lib/crypto/totp.ts';
import {
	PASSWORD,
	type Page,
	addPassword,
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
	unlock
} from './helpers.ts';

const NEW_PASSWORD = 'mrkev-lampa-9-jezero-kilt';

/** A code works only once, so each step of a test uses the next one. */
const phone = (secret: string, period: -1 | 0 | 1) =>
	totpCode(parseTotp(secret)!, Date.now() + period * 30_000);

async function firstStep(page: Page, username: string) {
	await page.goto('/login');
	await page.getByLabel('Uživatelské jméno').fill(username);
	await page.getByLabel('Hlavní heslo', { exact: true }).fill(PASSWORD);
	await page.getByRole('button', { name: 'Přihlásit se' }).click();
}

async function enterCode(page: Page, code: string) {
	await page.getByLabel('Kód z ověřovací aplikace').fill(code);
	await page.getByRole('button', { name: 'Potvrdit' }).click();
}

async function turnOnTwoFactor(page: Page) {
	await openSettings(page, 'Zabezpečení');
	const form = card(page, 'Ověření druhým krokem');
	await form.getByRole('button', { name: 'Nastavit' }).click();
	const secret = (await page.getByTestId('two-factor-secret').innerText()).replaceAll(' ', '');
	await form.getByLabel('Hlavní heslo').fill(PASSWORD);
	await form.getByLabel('Kód z aplikace').fill('000000');
	await form.getByRole('button', { name: 'Zapnout' }).click();
	await expect(form.getByText('Kód nesouhlasí')).toBeVisible();
	await form.getByLabel('Kód z aplikace').fill(await phone(secret, -1));
	await form.getByRole('button', { name: 'Zapnout' }).click();
	await expect(form.getByRole('button', { name: 'Vypnout' })).toBeVisible();
	return secret;
}

test('a forgotten master password is replaced with the recovery code', async ({ page }) => {
	const user = `olga-${run}`;
	const sent = recordRequests(page);
	await register(page, user);
	let code = '';

	await test.step('the code is offered right after registration', async () => {
		await page.getByLabel('Uživatelské jméno').fill(user);
		await page.getByLabel('Hlavní heslo', { exact: true }).fill(PASSWORD);
		await page.getByRole('button', { name: 'Přihlásit se' }).click();
		await expect(page.getByTestId('recovery-code')).toBeVisible();
		await page.getByLabel(/Pro kontrolu opište/).fill('XXXX');
		await page.getByRole('button', { name: 'Mám ho uložený' }).click();
		await expect(page.getByText(/skupina nesouhlasí/)).toBeVisible();

		await page.emulateMedia({ media: 'print' });
		await expect(page.locator('.print-sheet')).toBeVisible();
		await expect(page.locator('.print-sheet')).toContainText(user);
		await expect(page.getByRole('button', { name: 'Vytisknout' })).toBeHidden();
		if (process.env.SHOTS) await page.pdf({ path: `${process.env.SHOTS}/recovery.pdf` });
		await page.emulateMedia({ media: null });

		code = await keepRecoveryCode(page, 'Mám ho uložený');
		await expect(page).toHaveURL(/\/dashboard$/);
		await addPassword(page, 'Banka', 'tajne-heslo');
	});

	await test.step('recover with a sloppy copy of the code', async () => {
		await page.reload();
		await page.getByRole('link', { name: 'Zapomenuté heslo' }).click();
		await page.getByLabel('Uživatelské jméno').fill(user);
		await page.getByLabel('Záchranný kód').fill(code.replace(/^./, (c) => (c === 'A' ? 'B' : 'A')));
		await page.getByRole('button', { name: 'Pokračovat' }).click();
		await expect(page.getByText('je v něm překlep')).toBeVisible();
		await page.getByLabel('Záchranný kód').fill(code.toLowerCase().replaceAll('-', ' '));
		await page.getByRole('button', { name: 'Pokračovat' }).click();
		await page.getByLabel('Nové hlavní heslo', { exact: true }).fill(NEW_PASSWORD);
		await page.getByLabel('Nové hlavní heslo pro kontrolu').fill(NEW_PASSWORD);
		await page.getByRole('button', { name: 'Pokračovat' }).click();
		const newCode = await keepRecoveryCode(page, 'Dokončit obnovu');
		expect(newCode).not.toBe(code);
		await expect(page).toHaveURL(/\/dashboard$/);
		await page.getByRole('link', { name: 'Hesla', exact: true }).click();
		await expect(await reveal(page, 'Banka')).toContainText('tajne-heslo');
		expectNoPlaintext(sent, [NEW_PASSWORD, code, code.replaceAll('-', ''), newCode]);
	});

	await test.step('the old password and the old code no longer work', async () => {
		await page.reload();
		await unlock(page);
		await expect(page.getByText('Nesprávné uživatelské jméno nebo heslo')).toBeVisible();
		await unlock(page, NEW_PASSWORD);
		await expect(await reveal(page, 'Banka')).toContainText('tajne-heslo');
		await page.goto('/recovery');
		await page.getByLabel('Uživatelské jméno').fill(user);
		await page.getByLabel('Záchranný kód').fill(code);
		await page.getByRole('button', { name: 'Pokračovat' }).click();
		await expect(page.getByText('záchranný kód nesouhlasí')).toBeVisible();
	});
});

test('two-factor login, trusted devices and a lost phone', async ({ browser }) => {
	const user = `petr-${run}`;
	const page = await (await browser.newContext()).newPage();
	await register(page, user);
	await login(page, user);
	await openSettings(page, 'Zabezpečení');
	await expect(
		card(page, 'Ověření druhým krokem').getByText('Nejdřív si vytvořte záchranný kód')
	).toBeVisible();
	await card(page, 'Záchranný kód').getByLabel('Hlavní heslo').fill(PASSWORD);
	await page.getByRole('button', { name: 'Vytvořit záchranný kód' }).click();
	const recovery = await keepRecoveryCode(page, 'Mám ho uložený');
	const secret = await turnOnTwoFactor(page);
	const other = await (await browser.newContext()).newPage();

	await test.step('a tab stays trusted after a reload', async () => {
		await page.reload();
		await unlock(page);
		await enterCode(page, '000000');
		await expect(page.getByText('Kód nesouhlasí')).toBeVisible();
		await enterCode(page, await phone(secret, 0));
		await expect(card(page, 'Ověření druhým krokem')).toBeVisible();
		await page.reload();
		await unlock(page);
		await expect(card(page, 'Ověření druhým krokem')).toBeVisible();
	});

	await test.step('a remembered device until it is removed', async () => {
		await firstStep(other, user);
		await other.getByLabel('Na tomto zařízení se 30 dní neptat').check();
		await enterCode(other, await phone(secret, 1));
		await expect(other).toHaveURL(/\/dashboard$/);
		const tab = await other.context().newPage();
		await login(tab, user);
		await tab.close();

		await page.getByRole('link', { name: 'Zařízení', exact: true }).click();
		const devices = page.getByRole('list', { name: 'Důvěryhodná zařízení' });
		await expect(devices.getByRole('listitem')).toHaveCount(2);
		await expect(page.getByRole('list', { name: 'Poslední aktivita' })).toContainText(
			'Špatný ověřovací kód'
		);
		for (const left of [1, 0]) {
			await devices.getByRole('button', { name: 'Odebrat' }).first().click();
			await expect(devices.getByRole('listitem')).toHaveCount(left);
		}
	});

	await test.step('the recovery code replaces a lost phone', async () => {
		await other.reload();
		await unlock(other);
		await other.getByRole('button', { name: 'Nemám telefon' }).click();
		await other.getByLabel('Záchranný kód').fill(recovery);
		await other.getByRole('button', { name: 'Přihlásit se záchranným kódem' }).click();
		await expect(other.getByRole('button', { name: 'Vytvořit záchranný kód' })).toBeVisible();
		await expect(other.getByText('Nejdřív si vytvořte záchranný kód')).toBeVisible();
		await other.reload();
		await unlock(other);
		await expect(other.getByRole('button', { name: 'Vytvořit záchranný kód' })).toBeVisible();
	});
});
