import { parseTotp } from '#lib/crypto/totp.ts';
import {
	type CredentialSecret,
	type CustomField,
	MAX_FIELDS,
	MAX_HISTORY,
	MAX_URLS,
	readMeta,
	readSecret
} from '#lib/record.ts';
import { AppError } from '#lib/utils/errors.ts';
import { toSafeUrl } from '#lib/utils/safe-url.ts';
import { parseCsv } from './csv.ts';

export interface PlainCredential extends CredentialSecret {
	title: string;
	username: string;
	urls: string[];
	favorite: boolean;
	categories: string[];
}

/** Doplní výchozí hodnoty, i když údaje pocházejí ze starší zálohy nebo cizího souboru. */
export function toPlainCredential(raw: Record<string, unknown>): PlainCredential {
	const { title, username, urls } = readMeta(raw);
	const categories = Array.isArray(raw.categories) ? raw.categories.map(String) : [];
	const favorite = raw.favorite === true;
	return { title, username, urls, ...readSecret(raw), favorite, categories };
}

export interface PlainNote {
	title: string;
	content: string;
}

export interface PlainVault {
	credentials: PlainCredential[];
	notes: PlainNote[];
	categories: { name: string; color: string }[];
}

export interface ImportPreview extends PlainVault {
	source: string;
	/** Co se nepřenese, aby o tom uživatel věděl předem. */
	warnings: string[];
}

interface BitwardenItem {
	type: number;
	name?: string | null;
	notes?: string | null;
	folderId?: string | null;
	favorite?: boolean;
	fields?: { type?: number; name?: string | null; value?: string | null }[] | null;
	passwordHistory?: { password?: string; lastUsedDate?: string }[] | null;
	login?: {
		username?: string | null;
		password?: string | null;
		totp?: string | null;
		uris?: { uri?: string | null }[] | null;
	} | null;
}

const MAX_TITLE = 200;
const BITWARDEN_LOGIN = 1;
const BITWARDEN_NOTE = 2;
const BITWARDEN_HIDDEN_FIELD = 1;
/** Delší text by se do záznamu nemusel vejít, uloží se jako samostatná poznámka. */
const MAX_EXTRA_CHARS = 50_000;

interface Login extends Partial<Omit<PlainCredential, 'urls' | 'categories'>> {
	password: string;
	urls: string[];
	category?: string;
}

const asText = (fields: CustomField[]) =>
	fields.map(({ label, value }) => (label ? `${label}: ${value}` : value));

/** Sbírá záznamy z cizího správce a hlídá, aby se nic neztratilo potichu. */
class Collector {
	readonly credentials: PlainCredential[] = [];
	readonly notes: PlainNote[] = [];
	#withoutPassword = 0;
	#unsupported = 0;
	#tooLong = 0;

	login({ urls, category = '', totp = '', fields = [], notes = '', ...rest }: Login) {
		const safeUrls = urls.flatMap((url) => toSafeUrl(url) ?? []);
		const extraFields = [...fields];
		// Adresu aplikace z telefonu ani neznámý druh kódů neumíme použít, ale nesmí se ztratit
		for (const url of urls) {
			if (url.trim() && !toSafeUrl(url)) {
				extraFields.push({ label: 'Adresa', value: url, hidden: false });
			}
		}
		for (const url of safeUrls.splice(MAX_URLS)) {
			extraFields.push({ label: 'Adresa', value: url, hidden: false });
		}
		totp = totp.trim();
		if (totp && !parseTotp(totp)) {
			extraFields.push({ label: 'Klíč pro ověřovací kódy', value: totp, hidden: true });
			totp = '';
		}
		const title = (rest.title?.trim() || hostname(safeUrls[0]) || 'Bez názvu').slice(0, MAX_TITLE);

		if (!rest.password) {
			this.#withoutPassword++;
			const lines = [
				rest.username && `Uživatelské jméno: ${rest.username}`,
				...safeUrls,
				totp && `Klíč pro ověřovací kódy: ${totp}`,
				...asText(extraFields),
				notes
			];
			this.note(title, lines.filter(Boolean).join('\n'));
			return;
		}
		const extras = asText(extraFields).join('\n');
		const tooLong =
			extraFields.length > MAX_FIELDS || notes.length + extras.length > MAX_EXTRA_CHARS;
		if (tooLong) {
			this.#tooLong++;
			this.note(`${title} – poznámka`, [notes, extras].filter(Boolean).join('\n'));
		}
		this.credentials.push(
			toPlainCredential({
				...rest,
				title,
				urls: safeUrls,
				totp,
				notes: tooLong ? '' : notes,
				fields: tooLong ? [] : extraFields,
				categories: category.trim() ? [category.trim()] : []
			})
		);
	}

	note(title: string, content: string) {
		this.notes.push({ title: (title.trim() || 'Bez názvu').slice(0, MAX_TITLE), content });
	}

	skip() {
		this.#unsupported++;
	}

	finish(source: string): ImportPreview {
		if (!this.credentials.length && !this.notes.length) {
			throw new AppError('Soubor neobsahuje žádná hesla ani poznámky');
		}
		const names = [...new Set(this.credentials.flatMap((item) => item.categories))];
		const warnings = [
			this.#withoutPassword &&
				`${this.#withoutPassword}× záznam bez hesla. Uloží se jako poznámka.`,
			this.#tooLong &&
				`${this.#tooLong}× příliš dlouhý text u hesla. Uloží se jako samostatná poznámka.`,
			this.#unsupported &&
				`${this.#unsupported}× platební karta, identita nebo jiný typ, který PassOwl nepodporuje. Nepřenese se.`
		].filter((warning) => typeof warning === 'string');
		return {
			source,
			credentials: this.credentials,
			notes: this.notes,
			categories: names.map((name) => ({ name, color: '' })),
			warnings
		};
	}
}

function hostname(url: string | undefined): string {
	const safe = toSafeUrl(url);
	return safe ? new URL(safe).hostname : '';
}

/** Rozpozná export podle obsahu, ne podle názvu souboru. */
export function parseImport(text: string): ImportPreview {
	return text
		.trimStart()
		.replace(/^\uFEFF/, '')
		.startsWith('{')
		? parseBitwardenJson(text)
		: parseCsvExport(text);
}

function parseBitwardenJson(text: string): ImportPreview {
	let file;
	try {
		file = JSON.parse(text.replace(/^\uFEFF/, ''));
	} catch {
		throw new AppError('Soubor je poškozený, nejde o platný JSON');
	}
	if (file.encrypted) {
		throw new AppError(
			'Export z Bitwardenu je zašifrovaný. Vyexportujte ho jako nešifrovaný JSON.'
		);
	}
	if (!Array.isArray(file.items)) throw new AppError('Neznámý formát souboru');

	const folders = new Map<string, string>(
		(file.folders ?? file.collections ?? []).map((folder: { id: string; name: string }) => [
			folder.id,
			folder.name
		])
	);
	const result = new Collector();
	for (const item of file.items as BitwardenItem[]) {
		const fields = (item.fields ?? []).map(({ name, value, type }) => ({
			label: name ?? '',
			value: value ?? '',
			hidden: type === BITWARDEN_HIDDEN_FIELD
		}));
		if (item.type === BITWARDEN_NOTE) {
			const lines = [item.notes, ...asText(fields)];
			result.note(item.name ?? '', lines.filter(Boolean).join('\n'));
		} else if (item.type === BITWARDEN_LOGIN && item.login) {
			const { username, password, totp, uris } = item.login;
			result.login({
				title: item.name ?? '',
				username: username ?? '',
				password: password ?? '',
				urls: (uris ?? []).flatMap(({ uri }) => uri || []),
				category: folders.get(item.folderId ?? ''),
				notes: item.notes ?? '',
				totp: totp ?? '',
				favorite: item.favorite,
				fields,
				history: (item.passwordHistory ?? [])
					.map(({ password = '', lastUsedDate = '' }) => ({ password, changedAt: lastUsedDate }))
					.slice(0, MAX_HISTORY)
			});
		} else {
			result.skip();
		}
	}
	return result.finish('Bitwarden (JSON)');
}

/** Názvy sloupců v exportech různých správců. */
const COLUMNS = {
	title: ['name', 'title'],
	username: ['username', 'login_username'],
	password: ['password', 'login_password'],
	url: ['url', 'login_uri'],
	notes: ['note', 'notes', 'extra'],
	totp: ['totp', 'login_totp', 'otpauth'],
	category: ['category', 'folder', 'grouping', 'group'],
	favorite: ['favorite', 'fav']
};

function parseCsvExport(text: string): ImportPreview {
	const rows = parseCsv(text);
	const has = (name: string) => rows.length > 0 && name in rows[0];
	const bitwarden = has('login_password');
	// Prohlížeče, 1Password, LastPass, KeePassXC i vlastní export mají tyto sloupce
	if (!bitwarden && !(has('password') && has('url') && has('username'))) {
		throw new AppError(
			'Neznámý formát souboru. Podporujeme zálohu PassOwl, Bitwarden (JSON, CSV) a CSV z prohlížeče, 1Password, LastPass nebo KeePassXC.'
		);
	}

	const result = new Collector();
	for (const row of rows) {
		const get = (column: keyof typeof COLUMNS) =>
			COLUMNS[column].map((name) => row[name]).find(Boolean) ?? '';
		// Vlastní pole má Bitwarden v CSV jako řádky „název: hodnota“
		const notes = [get('notes'), bitwarden && row.fields].filter(Boolean).join('\n');
		if (bitwarden && row.type === 'note') {
			result.note(row.name, notes);
		} else if (bitwarden && row.type !== 'login') {
			result.skip();
		} else {
			result.login({
				title: get('title'),
				username: get('username'),
				password: get('password'),
				// Bitwarden odděluje víc adres čárkou, ta ale může být i v adrese
				urls: bitwarden ? get('url').split(/,(?=[a-z][a-z0-9+.-]*:)/i) : [get('url')],
				category: get('category'),
				notes,
				totp: get('totp'),
				favorite: ['1', 'true'].includes(get('favorite').toLowerCase())
			});
		}
	}
	return result.finish(bitwarden ? 'Bitwarden (CSV)' : 'CSV');
}
