import { type Page, expect } from '@playwright/test';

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

export const row = (page: Page, text: string) => page.getByRole('row').filter({ hasText: text });

export async function addPassword(page: Page, title: string, password: string) {
	await page.getByRole('link', { name: 'Hesla', exact: true }).click();
	await page.getByRole('button', { name: 'Přidat nové heslo' }).click();
	const form = page.getByRole('dialog');
	await form.getByLabel('Název *').fill(title);
	await form.getByLabel('Heslo *').fill(password);
	await form.getByRole('button', { name: 'Přidat heslo' }).click();
	await expect(form).toBeHidden();
}
