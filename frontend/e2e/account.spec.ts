import { readFile } from 'node:fs/promises';
import {
	PASSWORD,
	type Page,
	addPassword,
	agree,
	card,
	expect,
	login,
	openEntry,
	openSettings,
	recordRequests,
	register,
	reveal,
	row,
	run,
	test,
	unlock
} from './helpers.ts';

const NEW_PASSWORD = 'mrkev-lampa-9-jezero-kilt';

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
	await register(page, user);
	await login(page, user);
	await addPassword(page, 'Git', 'git-heslo');
	await openSettings(page, 'Zabezpečení');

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
		await expect(await reveal(page, 'Git')).toContainText('git-heslo');
	});

	let backup = '';
	await test.step('download a backup and a CSV', async () => {
		await openSettings(page, 'Zálohy a přenos');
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
			card(page, 'Export hesel do CSV')
				.getByRole('button')
				.click()
				.then(() => agree(page, 'Stáhnout CSV'))
		]);
		expect(await readFile(await csv.path(), 'utf8')).toContain('Git,,,git-heslo,,,');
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
		await expect(page.getByText('Zobrazeno hesel: 122')).toBeAttached();
		await page.getByLabel('Hledat v heslech').fill('w119.example');
		await expect(await reveal(page, 'Web 119')).toContainText('p119');
	});

	await test.step('delete the account, restore the backup into a new one', async () => {
		await openSettings(page, 'Účet');
		const form = card(page, 'Smazání účtu');
		await form.getByLabel('Hlavní heslo').fill('wrong password');
		await form.getByRole('button', { name: 'Smazat účet' }).click();
		await agree(page, 'Smazat účet natrvalo');
		await expect(form.getByText('Nesprávné hlavní heslo')).toBeVisible();
		await form.getByLabel('Hlavní heslo').fill(NEW_PASSWORD);
		await form.getByRole('button', { name: 'Smazat účet' }).click();
		await agree(page, 'Smazat účet natrvalo');
		await expect(page).toHaveURL(/\/login$/);

		await register(page, user);
		await login(page, user);
		await openSettings(page, 'Zálohy a přenos');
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
		await (await openEntry(pageF, 'Wi-Fi')).getByRole('button', { name: 'Sdílet' }).click();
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
	await openSettings(pageG, 'Účet');
	await card(pageG, 'Smazání účtu').getByLabel('Hlavní heslo').fill(PASSWORD);
	await card(pageG, 'Smazání účtu').getByRole('button', { name: 'Smazat účet' }).click();
	await agree(pageG, 'Smazat účet natrvalo');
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

test('profile picture is shrunk, encrypted and only for its owner', async ({ page }) => {
	const user = `obraz-${run}`;
	await register(page, user);
	await login(page, user);
	const sent = recordRequests(page);
	await openSettings(page, 'Účet');
	const settings = card(page, 'Profilový obrázek');
	const own = page.getByRole('banner').locator('img');

	await settings.getByLabel('Vyberte obrázek').setInputFiles({
		name: 'broken.png',
		mimeType: 'image/png',
		buffer: Buffer.from('not a picture')
	});
	await expect(page.getByText('prohlížeč jako obrázek neotevře')).toBeVisible();

	await settings.getByLabel('Vyberte obrázek').setInputFiles('static/icon-192.png');
	await expect(settings.locator('img')).toBeVisible();
	await settings.getByRole('button', { name: 'Uložit obrázek' }).click();
	await expect(settings.getByText('Profilový obrázek je změněný.')).toBeVisible();
	await expect(own.first()).toHaveAttribute('src', /^data:image\/jpeg;base64,/);
	const picture = (await own.first().getAttribute('src'))!;
	expect(sent.some((text) => text.includes('"avatar":"v2.'))).toBe(true);
	expect(sent.join()).not.toContain(picture.slice(30, 90));

	await page.reload();
	await unlock(page);
	await expect(own.first()).toHaveAttribute('src', picture);
	await settings.getByRole('button', { name: 'Odebrat obrázek' }).click();
	await expect(page.getByText('Profilový obrázek je odebraný.')).toBeVisible();
	await page.reload();
	await unlock(page);
	await expect(settings).toBeVisible();
	await expect(own).toHaveCount(0);
});
