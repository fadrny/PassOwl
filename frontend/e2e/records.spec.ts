import { encodeQR } from 'qr';
import {
	addPassword,
	agree,
	expect,
	login,
	openEntry,
	register,
	reveal,
	row,
	run,
	test,
	unlock
} from './helpers.ts';

const TOTP_URI =
	'otpauth://totp/Web:jan?secret=GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ&issuer=Web&digits=8';

const qrFile = (text: string) => ({
	name: 'qr.gif',
	mimeType: 'image/gif',
	buffer: Buffer.from(encodeQR(text, 'gif', { scale: 6 }))
});

test('login codes, password history, favourites and trash', async ({ page }) => {
	const user = `jana-${run}`;
	await register(page, user);
	await login(page, user);
	await addPassword(page, 'Banka', 'prvni-heslo');
	const form = page.getByRole('dialog').first();

	await test.step('a login code from a QR picture', async () => {
		await (await openEntry(page, 'Banka')).getByRole('button', { name: 'Upravit' }).click();
		await form.getByRole('button', { name: 'Ověřovací kódy' }).click();
		const picture = form.getByLabel('Obrázek s QR kódem');
		await picture.setInputFiles(qrFile('https://example.com'));
		await expect(form.getByText('QR kód neobsahuje klíč')).toBeVisible();
		await picture.setInputFiles({ ...qrFile(''), buffer: Buffer.from('not a picture') });
		await expect(form.getByText('Soubor není obrázek')).toBeVisible();
		await picture.setInputFiles(qrFile(TOTP_URI));
		await expect(form.getByLabel('Klíč pro ověřovací kódy')).toHaveValue(TOTP_URI);
		await form.getByRole('button', { name: 'Uložit změny' }).click();
		await expect(form).toBeHidden();

		const detail = await openEntry(page, 'Banka');
		await expect(detail.getByTestId('totp-code')).toHaveText(/\d{4}\s+\d{4}/);
		await detail.getByRole('button', { name: 'Kopírovat ověřovací kód' }).click();
		await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toMatch(/^\d{8}$/);
	});

	await test.step('the previous password can be returned and forgotten', async () => {
		const detail = await openEntry(page, 'Banka');
		await detail.getByRole('button', { name: 'Upravit' }).click();
		await form.getByLabel('Heslo *').fill('druhe-heslo');
		await form.getByRole('button', { name: 'Uložit změny' }).click();
		await expect(form).toBeHidden();
		await detail.getByText('Dřívější hesla (1)').click();
		await detail.getByRole('button', { name: 'Zobrazit dřívější heslo 1' }).click();
		await expect(detail).toContainText('prvni-heslo');
		await detail.getByRole('button', { name: 'Vrátit dřívější heslo 1' }).click();
		await agree(page, 'Vrátit heslo');
		await expect(detail.getByText('Dřívější hesla (2)')).toBeVisible();
		await expect(await reveal(page, 'Banka')).toContainText('prvni-heslo');
		await detail.getByText('Dřívější hesla (2)').click();
		await detail.getByRole('button', { name: 'Vymazat dřívější hesla' }).click();
		await agree(page, 'Vymazat');
		await expect(detail.getByText(/Dřívější hesla/)).toBeHidden();
		await expect(detail.getByTestId('totp-code')).toBeVisible();
	});

	await test.step('favourites', async () => {
		await addPassword(page, 'Alza', 'x');
		await (
			await openEntry(page, 'Banka')
		)
			.getByRole('button', { name: 'Přidat do oblíbených' })
			.click();
		await page.getByRole('button', { name: 'Oblíbené', exact: true }).click();
		await expect(row(page, 'Banka')).toBeVisible();
		await expect(row(page, 'Alza')).toBeHidden();
		await page.getByRole('link', { name: 'PassOwl' }).click();
		await expect(page.getByRole('region', { name: 'Oblíbené' })).toContainText('Banka');
		await page.getByRole('link', { name: 'Hesla', exact: true }).click();
	});

	await test.step('undo, restore and delete for good', async () => {
		const trash = async (title: string) => {
			await (
				await openEntry(page, title)
			)
				.getByRole('button', { name: 'Přesunout do koše' })
				.click();
			await expect(row(page, title)).toBeHidden();
		};
		await trash('Alza');
		await page.getByRole('button', { name: 'Vrátit', exact: true }).click();
		await expect(row(page, 'Alza')).toBeVisible();

		await trash('Alza');
		await trash('Banka');
		await page.reload();
		await unlock(page);
		await expect(page.getByText('Zatím tu nejsou žádná hesla')).toBeVisible();
		await page.getByRole('link', { name: 'Smazaná hesla v koši (2)' }).click();
		const list = page.getByRole('list', { name: 'Koš' });
		await expect(list).toContainText('zbývá 30 dní');
		await list
			.getByRole('listitem')
			.filter({ hasText: 'Banka' })
			.getByRole('button', { name: 'Obnovit' })
			.click();
		await expect(list).not.toContainText('Banka');
		await page.getByRole('button', { name: 'Vysypat koš' }).click();
		await agree(page, 'Vysypat koš');
		await expect(page.getByText('Koš je prázdný')).toBeVisible();
		await page.getByRole('link', { name: 'Hesla', exact: true }).click();
		await expect(await reveal(page, 'Banka')).toContainText('prvni-heslo');
	});
});

test('a trashed password disappears for the recipient, extras are shared on request', async ({
	browser
}) => {
	const [karel, lenka] = [`karel-${run}`, `lenka-${run}`];
	const owner = await (await browser.newContext()).newPage();
	const recipient = await (await browser.newContext()).newPage();
	await register(owner, karel);
	await register(recipient, lenka);
	await login(owner, karel);
	await login(recipient, lenka);
	await addPassword(owner, 'Wi-Fi', 'wifi-heslo');
	const dialog = owner.getByRole('dialog').first();

	await (await openEntry(owner, 'Wi-Fi')).getByRole('button', { name: 'Upravit' }).click();
	await dialog.getByLabel('Poznámka').fill('router je ve skříni');
	await dialog.getByRole('button', { name: 'Uložit změny' }).click();
	await expect(dialog).toBeHidden();
	await (await openEntry(owner, 'Wi-Fi')).getByRole('button', { name: 'Sdílet' }).click();
	await dialog.getByLabel('Sdílet s dalším uživatelem').fill(lenka);
	await dialog.getByRole('button', { name: 'Vyhledat' }).click();
	await dialog.getByRole('button', { name: /^Sdílet s uživatelem/ }).click();
	await expect(dialog.getByText('Sdíleno s uživateli (1)')).toBeVisible();

	const reload = async () => {
		await recipient.goto('/dashboard/passwords');
		await unlock(recipient);
	};
	await reload();
	await expect(await reveal(recipient, 'Wi-Fi')).toContainText('wifi-heslo');
	await expect(await openEntry(recipient, 'Wi-Fi')).not.toContainText('router');

	await dialog.getByLabel(/Sdílet i poznámku/).check();
	await expect(dialog.getByLabel(/Sdílet i poznámku/)).toBeEnabled();
	await expect(dialog.getByLabel(/Sdílet i poznámku/)).toBeChecked();
	await owner.keyboard.press('Escape');
	await reload();
	await expect(await openEntry(recipient, 'Wi-Fi')).toContainText('router je ve skříni');

	await (
		await openEntry(owner, 'Wi-Fi')
	)
		.getByRole('button', { name: 'Přesunout do koše' })
		.click();
	await expect(owner.getByText('zmizí i lidem')).toBeVisible();
	await agree(owner, 'Přesunout do koše');
	await expect(row(owner, 'Wi-Fi')).toBeHidden();
	await reload();
	await expect(recipient.getByText('Zatím tu nejsou žádná hesla')).toBeVisible();

	await owner.getByRole('button', { name: 'Vrátit', exact: true }).click();
	await expect(row(owner, 'Wi-Fi')).toBeVisible();
	await reload();
	await expect(row(recipient, 'Wi-Fi')).toBeVisible();
});
