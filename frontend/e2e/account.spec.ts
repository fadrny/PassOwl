import { type Page, expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { PASSWORD, addPassword, login, register, row, run, unlock } from './helpers.ts';

const NEW_PASSWORD = 'mrkev-lampa-9-jezero-kilt';

/** One card on the settings page, found by its heading. */
const card = (page: Page, title: string) => page.getByRole('region', { name: title });
const openPage = (page: Page, name: string) =>
	page.getByRole('link', { name, exact: true }).click();

async function importFile(page: Page, name: string, content: string) {
	const form = card(page, 'Import');
	await form
		.getByLabel('Soubor')
		.setInputFiles({ name, mimeType: 'text/plain', buffer: Buffer.from(content) });
	await form.getByRole('button', { name: 'Pokračovat' }).click();
	return form;
}

test('master password, backup, import and account deletion', async ({ browser }) => {
	const user = `erik-${run}`;
	const page = await (await browser.newContext()).newPage();
	page.on('dialog', (dialog) => dialog.accept());
	await register(page, user);
	await login(page, user);
	await addPassword(page, 'Git', 'git-heslo');
	await openPage(page, 'Nastavení');

	await test.step('change the master password', async () => {
		const form = card(page, 'Změna hlavního hesla');
		const fill = async (current: string) => {
			await form.getByLabel('Současné heslo').fill(current);
			await form.getByLabel('Nové heslo', { exact: true }).fill(NEW_PASSWORD);
			await form.getByLabel('Nové heslo pro kontrolu').fill(NEW_PASSWORD);
			await form.getByRole('button', { name: 'Změnit heslo' }).click();
		};
		await fill('wrong password');
		await expect(form.getByText('Nesprávné hlavní heslo')).toBeVisible();
		await fill(PASSWORD);
		await expect(form.getByRole('status').last()).toContainText('Hlavní heslo je změněné');

		// The session continues, and only the new password opens the vault
		await addPassword(page, 'Po změně', 'druhe-heslo');
		await page.reload();
		await unlock(page, PASSWORD);
		await expect(page.getByText('Nesprávné uživatelské jméno nebo heslo')).toBeVisible();
		await unlock(page, NEW_PASSWORD);
		await row(page, 'Git').getByRole('button', { name: 'Zobrazit' }).click();
		await expect(row(page, 'Git')).toContainText('git-heslo');
	});

	let backup = '';
	await test.step('download a backup and a CSV', async () => {
		await openPage(page, 'Nastavení');
		const form = card(page, 'Zašifrovaná záloha');
		await form.getByLabel('Heslo zálohy', { exact: true }).fill(PASSWORD);
		await form.getByLabel('Heslo zálohy pro kontrolu').fill(PASSWORD);
		const [file] = await Promise.all([
			page.waitForEvent('download'),
			form.getByRole('button', { name: 'Stáhnout zálohu' }).click()
		]);
		backup = await readFile(await file.path(), 'utf8');
		expect(backup).not.toContain('Git');

		const [csv] = await Promise.all([
			page.waitForEvent('download'),
			card(page, 'Export hesel do CSV').getByRole('button').click()
		]);
		expect(await readFile(await csv.path(), 'utf8')).toContain('Git,,,git-heslo,');
	});

	await test.step('import skips what is already there', async () => {
		const form = await importFile(page, 'zaloha.json', backup);
		await form.getByLabel('Heslo zálohy').fill(PASSWORD);
		await form.getByRole('button', { name: 'Pokračovat' }).click();
		await expect(form.getByText('Vynechá se 2')).toBeVisible();
		await expect(form.getByRole('button', { name: 'Importovat' })).toBeDisabled();
	});

	await test.step('import from a browser in batches', async () => {
		const lines = Array.from({ length: 120 }, (_, n) => `Web ${n},https://w${n}.example,jan,p${n}`);
		const csv = ['name,url,username,password', ...lines].join('\n');
		const form = await importFile(page, 'chrome.csv', csv);
		await expect(form.getByText('Přibude hesel: 120')).toBeVisible();
		await form.getByRole('button', { name: 'Importovat' }).click();
		await expect(form.getByText('Importováno záznamů: 120')).toBeVisible();
		await openPage(page, 'Hesla');
		await expect(page.getByText('Hesla (122)')).toBeVisible();
		await page.getByLabel('Hledat v heslech').fill('w119.example');
		await row(page, 'Web 119').getByRole('button', { name: 'Zobrazit' }).click();
		await expect(row(page, 'Web 119')).toContainText('p119');
	});

	await test.step('delete the account, restore the backup into a new one', async () => {
		await openPage(page, 'Nastavení');
		const form = card(page, 'Smazání účtu');
		await form.getByLabel('Hlavní heslo').fill('wrong password');
		await form.getByRole('button', { name: 'Smazat účet' }).click();
		await expect(form.getByText('Nesprávné hlavní heslo')).toBeVisible();
		await form.getByLabel('Hlavní heslo').fill(NEW_PASSWORD);
		await form.getByRole('button', { name: 'Smazat účet' }).click();
		await expect(page).toHaveURL(/\/login$/);

		await register(page, user);
		await login(page, user);
		await openPage(page, 'Nastavení');
		const restore = await importFile(page, 'zaloha.json', backup);
		await restore.getByLabel('Heslo zálohy').fill(PASSWORD);
		await restore.getByRole('button', { name: 'Pokračovat' }).click();
		await restore.getByRole('button', { name: 'Importovat' }).click();
		await expect(restore.getByText('Importováno záznamů: 2')).toBeVisible();
		await openPage(page, 'Hesla');
		await expect(row(page, 'Git')).toBeVisible();
	});
});

test('contacts are verified and a changed key has to be accepted', async ({ browser }) => {
	const [frida, gustav] = [`frida-${run}`, `gustav-${run}`];
	const pageF = await (await browser.newContext()).newPage();
	const pageG = await (await browser.newContext()).newPage();
	for (const page of [pageF, pageG]) page.on('dialog', (dialog) => dialog.accept());
	await register(pageF, frida);
	await register(pageG, gustav);
	await login(pageF, frida);
	await login(pageG, gustav);

	const showCode = async () => {
		await openPage(pageF, 'Kontakty');
		await pageF.getByLabel('Uživatelské jméno').fill(gustav);
		await pageF.getByRole('button', { name: 'Zobrazit kód' }).click();
		return (await pageF.getByTestId('contact-code').textContent()) ?? '';
	};
	const share = async () => {
		await openPage(pageF, 'Hesla');
		await row(pageF, 'Wi-Fi').getByRole('button', { name: 'Sdílet' }).click();
		const dialog = pageF.getByRole('dialog');
		await dialog.getByLabel('Sdílet s dalším uživatelem').fill(gustav);
		await dialog.getByRole('button', { name: 'Vyhledat' }).click();
		return dialog;
	};
	const closeDialog = () => pageF.keyboard.press('Escape');

	await addPassword(pageF, 'Wi-Fi', 'wifi-heslo');
	const code = await showCode();
	await openPage(pageG, 'Kontakty');
	await expect(pageG.getByTestId('own-code')).toHaveText(code);
	await pageF.getByRole('button', { name: 'Kód souhlasí' }).click();
	await expect(pageF.getByText(/^Ověřený od/)).toBeVisible();

	const dialog = await share();
	await expect(dialog.getByText(`${gustav}: ověřený kontakt`)).toBeVisible();
	await dialog.getByRole('button', { name: /^Sdílet s uživatelem/ }).click();
	await expect(dialog.getByText('Sdíleno s uživateli (1)')).toBeVisible();
	await closeDialog();

	// Same name, new account, new keys
	await openPage(pageG, 'Nastavení');
	await card(pageG, 'Smazání účtu').getByLabel('Hlavní heslo').fill(PASSWORD);
	await card(pageG, 'Smazání účtu').getByRole('button', { name: 'Smazat účet' }).click();
	await expect(pageG).toHaveURL(/\/login$/);
	await register(pageG, gustav);

	await pageF.reload();
	await unlock(pageF);
	await share();
	await expect(dialog.getByText('má jiný klíč než dříve')).toBeVisible();
	await closeDialog();
	expect(await showCode()).not.toBe(code);
	await pageF.getByRole('button', { name: /přijmout nový klíč/ }).click();
	await expect(pageF.getByTestId('contact-code')).toBeHidden();

	await share();
	await dialog.getByRole('button', { name: /^Sdílet s uživatelem/ }).click();
	await expect(dialog.getByText('Sdíleno s uživateli (1)')).toBeVisible();
	await login(pageG, gustav);
	await openPage(pageG, 'Hesla');
	await expect(row(pageG, 'Wi-Fi')).toContainText(frida);
});
