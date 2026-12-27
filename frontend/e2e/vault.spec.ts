import { type Page, expect, test } from '@playwright/test';

const PASSWORD = 'okurka-tramvaj-7-sova-zelí';
const run = Date.now().toString(36);
const alice = `alice-${run}`;
const bob = `bob-${run}`;

const SECRETS = {
	title: 'Tajna-banka',
	username: 'jan.tajny',
	url: 'https://tajna-banka.example/',
	password: 'Pr1sne-tajne!',
	changed: 'Zmenene-tajne!',
	note: 'Tajny-obsah-poznamky',
	category: 'Tajna-kategorie'
};

/** Collects everything a page sends to the API, to prove no secret leaves the browser. */
function recordRequests(page: Page): string[] {
	const sent: string[] = [];
	page.on('request', (request) => {
		sent.push(decodeURIComponent(request.url()), request.postData() ?? '');
	});
	return sent;
}

function expectNoPlaintext(sent: string[]) {
	const traffic = sent.join('\n');
	expect(traffic).toContain('wrapped_vault_key');
	for (const secret of [PASSWORD, ...Object.values(SECRETS)]) {
		const base64 = Buffer.from(secret).toString('base64').slice(0, 10);
		expect(traffic).not.toContain(secret);
		expect(traffic).not.toContain(base64);
	}
}

async function register(page: Page, username: string) {
	await page.goto('/register');
	await page.getByLabel('Uživatelské jméno').fill(username);
	await page.getByLabel('Hlavní heslo', { exact: true }).fill(PASSWORD);
	await page.getByLabel('Hlavní heslo pro kontrolu').fill(PASSWORD);
	await page.getByRole('checkbox').check();
	await page.getByRole('button', { name: 'Registrovat se' }).click();
	await expect(page).toHaveURL(/\/login\?registered=true/);
}

async function login(page: Page, username: string) {
	await page.goto('/login');
	await page.getByLabel('Uživatelské jméno').fill(username);
	await page.getByLabel('Hlavní heslo', { exact: true }).fill(PASSWORD);
	await page.getByRole('button', { name: 'Přihlásit se' }).click();
	await expect(page).toHaveURL(/\/dashboard$/);
}

async function unlock(page: Page, password = PASSWORD) {
	await page.getByLabel('Hlavní heslo', { exact: true }).fill(password);
	await page.getByRole('button', { name: 'Odemknout' }).click();
}

const row = (page: Page, text: string) => page.getByRole('row').filter({ hasText: text });

test('two users share a password from first login to revocation', async ({ browser }) => {
	test.setTimeout(120_000);
	const pageA = await (await browser.newContext()).newPage();
	const pageB = await (await browser.newContext()).newPage();
	const sentA = recordRequests(pageA);
	const sentB = recordRequests(pageB);
	const problems: string[] = [];
	for (const page of [pageA, pageB]) {
		page.on('dialog', (dialog) => dialog.accept());
		page.on('pageerror', (error) => problems.push(error.message));
		page.on('console', (message) => {
			// The deliberate wrong password below is logged by the browser as a failed request
			if (message.type() === 'error' && !message.text().includes('401')) {
				problems.push(message.text());
			}
		});
	}

	await register(pageA, alice);
	await register(pageB, bob);
	await login(pageA, alice);
	await login(pageB, bob);

	await test.step('category, password and note', async () => {
		await pageA.goto('/dashboard/categories');
		await unlock(pageA);
		await pageA.getByRole('button', { name: 'Přidat kategorii' }).click();
		await pageA.getByLabel('Název kategorie').fill(SECRETS.category);
		await pageA.getByRole('button', { name: 'Vytvořit kategorii' }).click();
		await expect(pageA.getByText(SECRETS.category)).toBeVisible();

		await pageA.getByRole('link', { name: 'Hesla', exact: true }).click();
		await pageA.getByRole('button', { name: 'Přidat nové heslo' }).click();
		const form = pageA.getByRole('dialog');
		await form.getByLabel('Název *').fill(SECRETS.title);
		await form.getByLabel('Uživatelské jméno').fill(SECRETS.username);
		await form.getByLabel('Heslo *').fill(SECRETS.password);
		await form.getByLabel('URL').fill('tajna-banka.example');
		await form.getByRole('button', { name: SECRETS.category }).click();
		await form.getByRole('button', { name: 'Přidat heslo' }).click();
		await expect(form).toBeHidden();
		await expect(row(pageA, SECRETS.title)).toContainText(SECRETS.category);

		await pageA.getByRole('link', { name: 'Poznámky', exact: true }).click();
		await pageA.getByRole('button', { name: 'Přidat poznámku' }).click();
		await pageA.getByLabel('Název *').fill('Poznámka');
		await pageA.getByLabel('Obsah').fill(SECRETS.note);
		await pageA.getByRole('button', { name: 'Vytvořit poznámku' }).click();
		await expect(pageA.getByRole('dialog')).toBeHidden();
		await expect(pageA.getByText(SECRETS.note)).toBeVisible();
	});

	await test.step('reveal, copy and search', async () => {
		await pageA.getByRole('link', { name: 'Hesla', exact: true }).click();
		const item = row(pageA, SECRETS.title);
		await expect(item).not.toContainText(SECRETS.password);
		await item.getByRole('button', { name: 'Zobrazit' }).click();
		await expect(item).toContainText(SECRETS.password);
		await item.getByRole('button', { name: 'Kopírovat heslo' }).click();
		await expect
			.poll(() => pageA.evaluate(() => navigator.clipboard.readText()))
			.toBe(SECRETS.password);

		await pageA.getByLabel('Hledat v heslech').fill('neexistuje');
		await expect(pageA.getByText('Nic nenalezeno')).toBeVisible();
		await pageA.getByLabel('Hledat v heslech').fill('TAJNÁ jan');
		await expect(row(pageA, SECRETS.title)).toBeVisible();
	});

	await test.step('share, then edit what the recipient sees', async () => {
		await row(pageA, SECRETS.title).getByRole('button', { name: 'Sdílet' }).click();
		const dialog = pageA.getByRole('dialog');
		await dialog.getByLabel('Sdílet s dalším uživatelem').fill(bob);
		await dialog.getByRole('button', { name: 'Vyhledat' }).click();
		await expect(dialog.getByTestId('contact-code')).toHaveText(/^(\d{5} ?){12}$/);
		await dialog.getByRole('button', { name: `Sdílet s uživatelem ${bob}` }).click();
		await expect(dialog.getByText('Sdíleno s uživateli (1)')).toBeVisible();
		await dialog.getByRole('button', { name: 'Zavřít', exact: true }).last().click();

		await pageB.goto('/dashboard/passwords');
		await unlock(pageB);
		await row(pageB, SECRETS.title).getByRole('button', { name: 'Zobrazit' }).click();
		await expect(row(pageB, SECRETS.title)).toContainText(SECRETS.password);

		await row(pageA, SECRETS.title).getByRole('button', { name: 'Upravit' }).click();
		await dialog.getByLabel('Nové heslo').fill(SECRETS.changed);
		await dialog.getByRole('button', { name: 'Uložit změny' }).click();
		await expect(dialog).toBeHidden();

		await pageB.reload();
		await unlock(pageB);
		await row(pageB, SECRETS.title).getByRole('button', { name: 'Zobrazit' }).click();
		await expect(row(pageB, SECRETS.title)).toContainText(SECRETS.changed);
	});

	await test.step('a substituted key stops sharing', async () => {
		// A dishonest server answers the lookup of Bob with somebody else's keys
		await pageA.route('**/users/lookup*', async (route) => {
			const url = new URL(route.request().url());
			url.searchParams.set('username', alice);
			const other = await (await route.fetch({ url: url.href })).json();
			await route.fulfill({ json: { ...other, id: 999_999, username: bob } });
		});
		await row(pageA, SECRETS.title).getByRole('button', { name: 'Sdílet' }).click();
		const dialog = pageA.getByRole('dialog');
		await dialog.getByLabel('Sdílet s dalším uživatelem').fill(bob);
		await dialog.getByRole('button', { name: 'Vyhledat' }).click();
		await expect(dialog.getByText('má jiný klíč než dříve')).toBeVisible();
		await expect(dialog.getByRole('button', { name: /^Sdílet s uživatelem/ })).toBeHidden();
		await pageA.unroute('**/users/lookup*');
	});

	await test.step('revoke', async () => {
		const dialog = pageA.getByRole('dialog');
		await dialog.getByRole('button', { name: 'Zrušit sdílení' }).click();
		await expect(dialog.getByText('Sdíleno s uživateli (0)')).toBeVisible();
		await pageB.reload();
		await unlock(pageB);
		await expect(pageB.getByText('Zatím s vámi nikdo nesdílel žádná hesla.')).toBeVisible();
	});

	await test.step('lock and unlock', async () => {
		await pageA.reload();
		await expect(pageA.getByText('Trezor je zamčený')).toBeVisible();
		await expect(pageA.getByText(SECRETS.title)).toBeHidden();
		await unlock(pageA, 'wrong password');
		await expect(pageA.getByText('Nesprávné uživatelské jméno nebo heslo')).toBeVisible();
		await unlock(pageA);
		await expect(row(pageA, SECRETS.title)).toBeVisible();
	});

	expectNoPlaintext(sentA);
	expect(sentB.join('\n')).not.toContain(SECRETS.password);
	expect(problems).toEqual([]);
});

test('an idle vault warns, locks and drops its content', async ({ page }) => {
	const carol = `carol-${run}`;
	await page.clock.install();
	await register(page, carol);
	await login(page, carol);
	await page.getByRole('link', { name: 'Poznámky', exact: true }).click();
	await page.getByRole('button', { name: 'Přidat poznámku' }).click();
	await page.getByLabel('Název *').fill(SECRETS.title);
	await page.getByRole('button', { name: 'Vytvořit poznámku' }).click();
	await expect(page.getByRole('dialog')).toBeHidden();
	await expect(page.getByText(SECRETS.title)).toBeVisible();

	await page.clock.fastForward('14:20');
	await expect(page.getByRole('alert')).toContainText('trezor zamkne');
	await page.clock.fastForward('01:00');
	await expect(page.getByText('Trezor je zamčený')).toBeVisible();
	await expect(page.getByText(SECRETS.title)).toBeHidden();
	const stored = await page.evaluate(() => ({ ...localStorage, ...sessionStorage }));
	const own = Object.entries(stored).filter(([key]) => !key.startsWith('sveltekit:'));
	expect(own).toEqual([['passowl:username', carol]]);
	expect(JSON.stringify(stored)).not.toContain(SECRETS.title);
});

test('the dashboard is closed to visitors', async ({ page }) => {
	await page.goto('/dashboard/passwords');
	await expect(page).toHaveURL(/\/login$/);
});
