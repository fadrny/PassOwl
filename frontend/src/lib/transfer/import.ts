import { AppError } from '#lib/utils/errors.ts';
import { toSafeUrl } from '#lib/utils/safe-url.ts';
import { parseCsv } from './csv.ts';

export interface PlainCredential {
	title: string;
	username: string;
	url: string;
	password: string;
	categories: string[];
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
	fields?: { name?: string | null; value?: string | null }[] | null;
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

/** Sbírá záznamy z cizího správce a hlídá, aby se nic neztratilo potichu. */
class Collector {
	readonly credentials: PlainCredential[] = [];
	readonly notes: PlainNote[] = [];
	#droppedUrls = 0;
	#withoutPassword = 0;
	#unsupported = 0;

	login(
		title: string,
		username: string,
		password: string,
		url: string,
		category = '',
		extra: string[] = []
	) {
		title = (title.trim() || hostname(url) || 'Bez názvu').slice(0, MAX_TITLE);
		const safeUrl = toSafeUrl(url) ?? '';
		if (url.trim() && !safeUrl) {
			this.#droppedUrls++;
			extra = [...extra, `Adresa: ${url}`];
		}
		if (password) {
			this.credentials.push({
				title,
				username,
				url: safeUrl,
				password,
				categories: category.trim() ? [category.trim()] : []
			});
		} else {
			this.#withoutPassword++;
			extra = [username && `Uživatelské jméno: ${username}`, safeUrl, ...extra];
		}
		const content = extra.filter(Boolean).join('\n');
		if (content) this.note(`${title} – poznámka`, content);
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
			this.#droppedUrls &&
				`${this.#droppedUrls}× adresa, která není webová. Uloží se do poznámky u hesla.`,
			this.#withoutPassword &&
				`${this.#withoutPassword}× záznam bez hesla. Uloží se jako poznámka.`,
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

function hostname(url: string): string {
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
		const extra = [
			item.notes ?? '',
			...(item.fields ?? []).map((field) => `${field.name ?? ''}: ${field.value ?? ''}`)
		];
		if (item.type === BITWARDEN_NOTE) {
			result.note(item.name ?? '', extra.filter(Boolean).join('\n'));
		} else if (item.type === BITWARDEN_LOGIN && item.login) {
			const { username, password, totp, uris } = item.login;
			const [first, ...others] = (uris ?? []).map(({ uri }) => uri ?? '').filter(Boolean);
			if (totp) extra.push(`Klíč pro ověřovací kódy (TOTP): ${totp}`);
			extra.push(...others.map((uri) => `Další adresa: ${uri}`));
			const folder = folders.get(item.folderId ?? '') ?? '';
			result.login(item.name ?? '', username ?? '', password ?? '', first ?? '', folder, extra);
		} else {
			result.skip();
		}
	}
	return result.finish('Bitwarden (JSON)');
}

function parseCsvExport(text: string): ImportPreview {
	const rows = parseCsv(text);
	const has = (name: string) => rows.length > 0 && name in rows[0];
	const result = new Collector();

	if (has('login_password')) {
		for (const row of rows) {
			const extra = [row.notes, row.fields, row.login_totp && `TOTP: ${row.login_totp}`];
			if (row.type === 'note') result.note(row.name, extra.filter(Boolean).join('\n'));
			else if (row.type === 'login') {
				const { name, login_username, login_password, login_uri, folder } = row;
				result.login(name, login_username, login_password, login_uri, folder, extra);
			} else result.skip();
		}
		return result.finish('Bitwarden (CSV)');
	}
	// Chrome, Edge, Brave a vlastní export mají stejné sloupce, Firefoxu chybí název
	if (has('password') && has('url') && has('username')) {
		for (const row of rows) {
			const { name = '', username, password, url, category = '', note = '' } = row;
			result.login(name, username, password, url, category, [note]);
		}
		return result.finish('Prohlížeč nebo CSV');
	}
	throw new AppError(
		'Neznámý formát souboru. Podporujeme zálohu PassOwl, Bitwarden (JSON, CSV) a CSV z prohlížeče.'
	);
}
