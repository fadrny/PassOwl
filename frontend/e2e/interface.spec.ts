import AxeBuilder from '@axe-core/playwright';
import {
	type Page,
	addAuthenticator,
	addPasskey,
	addPassword,
	authenticatorCode,
	card,
	expect,
	keepRecoveryCode,
	login,
	openEntry,
	register,
	row,
	run,
	PASSWORD,
	test,
	unlock
} from './helpers.ts';

const PHONE = { width: 360, height: 740 };
const DESKTOP = { width: 1280, height: 800 };

/** Automatic accessibility rules (WCAG A and AA) and no sideways scrolling, in both themes. */
async function audit(page: Page, name: string, themes: ('light' | 'dark')[] = ['light', 'dark']) {
	for (const colorScheme of themes) {
		await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
		const { violations } = await new AxeBuilder({ page })
			.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
			.analyze();
		const found = violations.map(
			({ id, nodes }) => `${id}: ${nodes[0].html.slice(0, 160)} ${nodes[0].failureSummary}`
		);
		expect.soft(found, `${name} (${colorScheme})`).toEqual([]);
		if (process.env.SHOTS) {
			const size = page.viewportSize()!.width < 768 ? 'phone' : 'desktop';
			await page.screenshot({ path: `${process.env.SHOTS}/${size}-${name}-${colorScheme}.png` });
		}
	}
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth
	);
	expect.soft(overflow, `${name} scrolls sideways`).toBe(0);
}

const nav = (page: Page, name: string) => page.getByRole('link', { name, exact: true }).click();

for (const [device, size] of Object.entries({ computer: DESKTOP, phone: PHONE })) {
	test(`screens are accessible on a ${device}`, async ({ page }) => {
		test.setTimeout(90_000);
		await page.setViewportSize(size);
		for (const path of ['', 'login', 'register', 'recovery']) {
			await page.goto(`/${path}`);
			await audit(page, path || 'home');
		}

		await page.setViewportSize(DESKTOP);
		const user = `hana-${device}-${run}`;
		await register(page, user);
		await login(page, user);
		await audit(page, 'overview-empty', ['light']);
		await nav(page, 'Kategorie');
		await page.getByRole('button', { name: 'Přidat kategorii' }).click();
		await page.getByLabel('Název kategorie').fill('Práce');
		await page.getByRole('button', { name: 'Žlutá' }).click();
		await audit(page, 'category-form');
		await page.getByRole('button', { name: 'Vytvořit kategorii' }).click();
		await expect(page.getByRole('dialog')).toBeHidden();
		await addPassword(page, 'Účet s velmi dlouhým názvem, který se na řádek nikdy nevejde', 'x1!');
		for (const title of ['GitHub', 'Seznam', 'Netflix'])
			await addPassword(page, title, 'Ab1!Ab1!O0');
		await nav(page, 'Poznámky');
		await page.getByRole('button', { name: 'Přidat poznámku' }).click();
		await page.getByLabel('Název *').fill('Kód ke sklepu');
		await page.getByLabel('Obsah').fill('4711, dvakrát otočit');
		await page.getByRole('button', { name: 'Vytvořit poznámku' }).click();
		await expect(page.getByRole('dialog')).toBeHidden();

		await page.setViewportSize(size);
		await page.goto('/dashboard/passwords');
		await audit(page, 'locked');
		await unlock(page);
		await expect(row(page, 'GitHub')).toBeVisible();
		await audit(page, 'passwords');
		await row(page, 'GitHub').getByRole('button').first().click();
		await page.getByRole('button', { name: 'Zobrazit heslo' }).click();
		await audit(page, 'detail');
		await page.getByRole('button', { name: 'Upravit' }).click();
		await page.getByRole('button', { name: 'Vygenerovat' }).click();
		await page.getByRole('button', { name: 'Vlastní pole' }).click();
		await page.getByLabel('Název pole').fill('PIN');
		await page.getByLabel('Hodnota').fill('4711');
		await page.getByLabel('Poznámka').fill('Záložní kódy jsou v trezoru doma.');
		await page.getByRole('button', { name: 'Ověřovací kódy' }).click();
		await page.getByLabel('Klíč pro ověřovací kódy').fill('JBSWY3DPEHPK3PXP');
		await expect(page.getByTestId('totp-code')).toHaveText(/\d/);
		await audit(page, 'password-form');
		await page.getByRole('button', { name: 'Uložit změny' }).click();
		await expect(page.getByRole('button', { name: 'Uložit změny' })).toBeHidden();
		await page.getByText('Dřívější hesla (1)').click();
		await page.getByRole('button', { name: 'Přidat do oblíbených' }).click();
		await expect(page.getByRole('button', { name: 'Odebrat z oblíbených' })).toBeVisible();
		await audit(page, 'detail-full');
		await page.getByRole('button', { name: 'Sdílet' }).click();
		await audit(page, 'share');
		await page.keyboard.press('Escape');
		await page.goBack();
		await expect(page.getByRole('button', { name: 'Upravit' })).toBeHidden();

		await row(page, 'Netflix').getByRole('button').first().click();
		await page.getByRole('button', { name: 'Přesunout do koše' }).click();
		await expect(page.getByText('„Netflix“ je v koši.')).toBeVisible();
		await audit(page, 'undo', ['light']);
		await page.getByRole('link', { name: 'Smazaná hesla v koši (1)' }).click();
		await expect(page.getByRole('list', { name: 'Koš' })).toContainText('Netflix');
		await audit(page, 'trash');

		await nav(page, 'Poznámky');
		await audit(page, 'notes');
		await nav(page, 'Kontakty');
		await audit(page, 'contacts');
		const secondary = async (name: string) => {
			if (size === PHONE) await page.getByRole('button', { name: 'Více' }).click();
			await nav(page, name);
		};
		if (size === PHONE) {
			await page.getByRole('button', { name: 'Více' }).click();
			await audit(page, 'more');
			await page.keyboard.press('Escape');
		}
		await secondary('Kategorie');
		await audit(page, 'categories');
		await secondary('Nastavení');
		for (const section of [
			'Zabezpečení',
			'Zařízení',
			'Zálohy a přenos',
			'Vzhled a zamykání',
			'Účet'
		]) {
			await nav(page, section);
			await audit(page, `settings-${section}`);
		}
		await nav(page, 'Zabezpečení');
		await addAuthenticator(page);
		await addPasskey(page);
		await expect(page.getByRole('list', { name: 'Přístupové klíče' })).toBeVisible();
		await audit(page, 'passkeys');
		await card(page, 'Záchranný kód').getByLabel('Hlavní heslo').fill(PASSWORD);
		await page.getByRole('button', { name: 'Vytvořit záchranný kód' }).click();
		await expect(page.getByTestId('recovery-code')).toBeVisible();
		await audit(page, 'recovery-code');
		await keepRecoveryCode(page, 'Mám ho uložený');
		await page.getByRole('button', { name: 'Nastavit' }).click();
		await card(page, 'Ověření druhým krokem').scrollIntoViewIfNeeded();
		await audit(page, 'two-factor-setup');
		const secret = (await page.getByTestId('two-factor-secret').innerText()).replaceAll(' ', '');
		await page.getByLabel('Kód z aplikace').fill(await authenticatorCode(secret, -1));
		await card(page, 'Ověření druhým krokem').getByLabel('Hlavní heslo').fill(PASSWORD);
		await page.getByRole('button', { name: 'Zapnout' }).click();
		await expect(page.getByRole('button', { name: 'Vypnout' })).toBeVisible();
		await page.reload();
		await page.getByRole('button', { name: 'Otisk' }).click();
		await expect(page.getByRole('button', { name: 'Vypnout' })).toBeVisible();
		await page.reload();
		await expect(page.getByText('Trezor je zamčený')).toBeVisible();
		await audit(page, 'locked-passkey');
		await unlock(page);
		await expect(page.getByLabel('Kód z ověřovací aplikace')).toBeVisible();
		await audit(page, 'second-step');
		await page.getByLabel('Kód z ověřovací aplikace').fill(await authenticatorCode(secret, 0));
		await page.getByRole('button', { name: 'Potvrdit' }).click();
		await nav(page, 'Zařízení');
		await expect(page.getByRole('list', { name: 'Důvěryhodná zařízení' })).toBeVisible();
		await audit(page, 'devices');
		await nav(page, 'PassOwl');
		await expect(page.getByText('Naposledy upravené')).toBeVisible();
		await audit(page, 'overview');
	});
}

test('keyboard, unsaved changes and device settings', async ({ page }) => {
	const user = `ivan-${run}`;
	await register(page, user);
	await login(page, user);
	for (const title of ['Banka', 'Alza', 'Cukrárna']) await addPassword(page, title, 'heslo-1');

	await test.step('search and move by keyboard', async () => {
		await nav(page, 'Poznámky');
		await expect(page.getByRole('heading', { name: 'Poznámky', exact: true })).toBeVisible();
		await page.keyboard.press('Control+k');
		await expect(page.getByLabel('Hledat v heslech')).toBeFocused();
		await page.keyboard.press('ArrowDown');
		await page.keyboard.press('ArrowDown');
		await page.keyboard.press('Enter');
		await expect(page.getByRole('region', { name: 'Banka' })).toBeVisible();
		await page.keyboard.press('ArrowDown');
		await page.keyboard.press('Enter');
		await expect(page.getByRole('region', { name: 'Cukrárna' })).toBeVisible();
		await page.keyboard.press('Escape');
		await expect(page.getByRole('region', { name: 'Cukrárna' })).toBeHidden();
		await page.keyboard.press('/');
		await expect(page.getByLabel('Hledat v heslech')).toBeFocused();
	});

	await test.step('unsaved changes are not lost by accident', async () => {
		await (await openEntry(page, 'Alza')).getByRole('button', { name: 'Upravit' }).click();
		const form = page.getByRole('dialog').first();
		await form.getByLabel('Název *').fill('Alza CZ');
		await page.keyboard.press('Escape');
		await expect(page.getByText('Zahodit změny?')).toBeVisible();
		await page.getByRole('dialog').last().getByRole('button', { name: 'Zrušit' }).click();
		await expect(form.getByLabel('Název *')).toHaveValue('Alza CZ');
		await form.getByRole('button', { name: 'Uložit změny' }).click();
		await expect(row(page, 'Alza CZ')).toBeVisible();
	});

	await test.step('theme and lock time stay on this device', async () => {
		const theme = () => page.evaluate(() => document.documentElement.dataset.theme);
		await nav(page, 'Nastavení');
		await nav(page, 'Vzhled a zamykání');
		await page.getByLabel('Tmavý').check();
		expect(await theme()).toBe('dark');
		await page.getByLabel('60 minut').check();
		await page.reload();
		expect(await theme()).toBe('dark');
		await unlock(page);
		await expect(page.getByLabel('60 minut')).toBeChecked();
		await page.getByRole('radiogroup', { name: 'Vzhled' }).getByLabel('Podle zařízení').check();
		expect(await theme()).toBe('light');
	});
});

test('another guardian stands at the door on every visit', async ({ page }) => {
	const caption = page.getByText(/Medúzy|Argos|Janus|Kerberos|Sfinga/);
	let previous = '';
	for (let visit = 0; visit < 4; visit++) {
		await page.goto('/login');
		await expect(caption).toBeVisible();
		const current = await caption.innerText();
		expect(current).not.toBe(previous);
		previous = current;
	}

	await page.getByRole('button', { name: 'Zastavit pohyb obrazu' }).click();
	await page.reload();
	await expect(page.getByRole('button', { name: 'Rozhýbat obraz' })).toBeVisible();
	await expect(page.locator('.living.alive')).toHaveCount(0);
});

test('pictures stand still for people who asked for less motion, until they press play', async ({
	page
}) => {
	const videos: string[] = [];
	page.on('request', (request) => request.url().endsWith('.mp4') && videos.push(request.url()));
	await page.emulateMedia({ reducedMotion: 'reduce' });
	for (const path of ['/login', '/register']) {
		await page.goto(path);
		await expect(page.locator('.living')).toBeVisible();
		await expect(page.getByRole('button', { name: 'Rozhýbat obraz' })).toBeVisible();
	}
	await page.waitForLoadState('networkidle');
	expect(videos).toEqual([]);

	await page.getByRole('button', { name: 'Rozhýbat obraz' }).click();
	await expect(page.locator('.living.alive')).toBeVisible();
	await page.reload();
	await expect(page.locator('.living.alive')).toBeVisible();
	await page.getByRole('button', { name: 'Zastavit pohyb obrazu' }).click();
	await expect(page.locator('.living.alive')).toHaveCount(0);
});

test('the picture is part of the page and is already there without JavaScript', async ({
	browser
}) => {
	const context = await browser.newContext({ javaScriptEnabled: false });
	const page = await context.newPage();
	for (const path of ['/login', '/register', '/recovery', '/']) {
		await page.goto(path);
		const preloaded = await page
			.locator('link[rel=preload][as=image]')
			.evaluateAll((links) => links.map((link) => link.getAttribute('href')!));
		expect(preloaded.length).toBeGreaterThan(0);
		const plates = await page
			.locator('.plate')
			.evaluateAll((all) => all.map((plate) => plate.getAttribute('style')).join());
		for (const url of preloaded) expect(plates).toContain(url);
	}
	await context.close();
});

test('a sleeping server is given time to wake up', async ({ page }) => {
	let awake = false;
	const early: string[] = [];
	await page.route(/localhost:8000/, async (route) => {
		if (awake) return route.continue();
		if (route.request().url().endsWith('/health')) return route.fulfill({ status: 503 });
		early.push(route.request().url());
		return route.abort();
	});
	await page.goto('/login');
	await expect(page.getByText('Server se probouzí')).toBeVisible();
	await page.getByLabel('Uživatelské jméno').fill(`nobody-${run}`);
	await page.getByLabel('Hlavní heslo', { exact: true }).fill('something-1');
	await page.getByRole('button', { name: 'Přihlásit se' }).click();
	await page.waitForTimeout(1000);
	expect(early).toEqual([]);

	awake = true;
	await expect(page.getByText('Server je vzhůru.')).toBeVisible();
	await expect(page.getByText('Nesprávné uživatelské jméno nebo heslo')).toBeVisible();
	await expect(page.getByText('Server se probouzí')).toBeHidden();
});
