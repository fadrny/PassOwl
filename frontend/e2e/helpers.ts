import { type Page, expect, test } from '@playwright/test';
import { parseTotp, totpCode } from '../src/lib/crypto/totp.ts';

export { type Page, expect, test };

export const PASSWORD = 'okurka-tramvaj-7-sova-zelí';

/** Makes usernames unique, so the tests can run again on the same database. */
export const run = Date.now().toString(36);

export async function register(page: Page, username: string) {
	await page.goto('/register');
	await page.getByLabel('Uživatelské jméno').fill(username);
	await page.getByLabel('Hlavní heslo', { exact: true }).fill(PASSWORD);
	await page.getByLabel('Hlavní heslo pro kontrolu').fill(PASSWORD);
	await page.getByRole('checkbox').check();
	await page.getByRole('button', { name: 'Registrovat se' }).click();
	await expect(page).toHaveURL(/\/login\?registered=true/);
}

export async function login(page: Page, username: string, password = PASSWORD) {
	await page.goto('/login');
	await page.getByLabel('Uživatelské jméno').fill(username);
	await page.getByLabel('Hlavní heslo', { exact: true }).fill(password);
	await page.getByRole('button', { name: 'Přihlásit se' }).click();
	await expect(page).toHaveURL(/\/dashboard$/);
}

export async function unlock(page: Page, password = PASSWORD) {
	await page.getByLabel('Hlavní heslo', { exact: true }).fill(password);
	await page.getByRole('button', { name: 'Odemknout' }).click();
}

/**
 * What an authenticator app shows now, one period ago or one period ahead. The server accepts one
 * period of difference, so near the end of a period it waits for the next one to begin.
 */
export async function authenticatorCode(secret: string, period: -1 | 0 | 1) {
	const left = 30_000 - (Date.now() % 30_000);
	if (left < 6_000) await new Promise((resolve) => setTimeout(resolve, left + 100));
	return totpCode(parseTotp(secret)!, Date.now() + period * 30_000);
}

/** One line of the password list. */
export const row = (page: Page, text: string) =>
	page.getByRole('list', { name: 'Hesla' }).getByRole('listitem').filter({ hasText: text });

/** Opens a password beside the list and returns the detail panel. */
export async function openEntry(page: Page, title: string) {
	const detail = page.getByRole('region', { name: title, exact: true });
	if (!(await detail.isVisible())) await row(page, title).getByRole('button').first().click();
	await expect(detail).toBeVisible();
	return detail;
}

export async function reveal(page: Page, title: string) {
	const detail = await openEntry(page, title);
	await detail.getByRole('button', { name: 'Zobrazit heslo' }).click();
	return detail;
}

/** Answers the question in the dialog that opened last. */
export async function agree(page: Page, action: string | RegExp) {
	await page.getByRole('dialog').last().getByRole('button', { name: action }).click();
}

export async function openSettings(page: Page, section: string) {
	await page.getByRole('link', { name: 'Nastavení', exact: true }).click();
	const link = page.getByRole('link', { name: section, exact: true });
	await link.click();
	await expect(link).toHaveAttribute('aria-current', 'page');
	// SvelteKit then moves focus to the top of the page, and text typed at that moment would be lost
	await page.evaluate(
		() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
	);
}

export async function addPassword(page: Page, title: string, password: string) {
	await page.getByRole('link', { name: 'Hesla', exact: true }).click();
	await page.getByRole('button', { name: 'Přidat nové heslo' }).click();
	const form = page.getByRole('dialog');
	await form.getByLabel('Název *').fill(title);
	await form.getByLabel('Heslo *').fill(password);
	await form.getByRole('button', { name: 'Přidat heslo' }).click();
	await expect(form).toBeHidden();
}

/** Collects everything a page sends to the API, to prove no secret leaves the browser. */
export function recordRequests(page: Page): string[] {
	const sent: string[] = [];
	page.on('request', (request) => {
		sent.push(decodeURIComponent(request.url()), request.postData() ?? '');
	});
	return sent;
}

export function expectNoPlaintext(sent: string[], secrets: string[]) {
	const traffic = sent.join('\n');
	expect(traffic).toContain('wrapped_vault_key');
	for (const secret of [PASSWORD, ...secrets]) {
		const base64 = Buffer.from(secret).toString('base64').slice(0, 10);
		expect(traffic).not.toContain(secret);
		expect(traffic).not.toContain(base64);
	}
}

/** One card on the settings page, found by its heading. */
export const card = (page: Page, title: string) => page.getByRole('region', { name: title });

/** Reads the code from the screen like a person with a pencil and retypes the group it asks for. */
export async function keepRecoveryCode(page: Page, button: string) {
	await expect(page.getByTestId('recovery-code')).toBeVisible();
	const groups = await page
		.getByTestId('recovery-code')
		.locator('li span:last-child')
		.allInnerTexts();
	const check = page.getByLabel(/Pro kontrolu opište/);
	const label = await page.getByText(/Pro kontrolu opište/).innerText();
	await check.fill(groups[parseInt(label.match(/\d+/)![0]) - 1]);
	await page.getByRole('button', { name: button }).click();
	return groups.join('-');
}

/** A simulated phone or laptop with a fingerprint reader. Works in Chromium only. */
export async function addAuthenticator(page: Page, hasPrf = true) {
	const cdp = await page.context().newCDPSession(page);
	await cdp.send('WebAuthn.enable');
	const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', {
		options: {
			protocol: 'ctap2',
			ctap2Version: 'ctap2_1',
			transport: 'internal',
			hasResidentKey: true,
			hasUserVerification: true,
			isUserVerified: true,
			automaticPresenceSimulation: true,
			hasPrf
		}
	});
	return {
		/** Another finger: the person is not who the device expects. */
		verify: (isUserVerified: boolean) =>
			cdp.send('WebAuthn.setUserVerified', { authenticatorId, isUserVerified })
	};
}

export const usePasskeyButton = (page: Page) =>
	page.getByRole('button', { name: 'Otisk, obličej nebo PIN' }).click();

export async function addPasskey(page: Page) {
	const form = card(page, 'Odemykání otiskem');
	await form.getByRole('button', { name: 'Přidat přístupový klíč' }).click();
	await form.getByLabel('Hlavní heslo').fill(PASSWORD);
	await form.getByRole('button', { name: 'Pokračovat' }).click();
	return form;
}
