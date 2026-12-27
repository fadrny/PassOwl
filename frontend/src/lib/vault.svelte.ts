import { type PublicUser, contacts } from '#lib/contacts.svelte.ts';
import { openJson, sealJson } from '#lib/crypto/envelope.ts';
import { openShare, sealShare } from '#lib/crypto/sharing.ts';
import { parseTotp } from '#lib/crypto/totp.ts';
import type { Entry } from '#lib/entries.ts';
import {
	type CredentialMeta,
	type CredentialSecret,
	keepOldPassword,
	readMeta,
	readSecret
} from '#lib/record.ts';
import { api } from '#lib/services/api-client.ts';
import type {
	Credential as ApiCredential,
	CredentialCreate,
	Item as ApiItem,
	Note as ApiNote,
	ReceivedShare as ApiReceivedShare
} from '#lib/services/api.ts';
import { type Keys, session } from '#lib/session.svelte.ts';
import type { PlainCredential, PlainVault } from '#lib/transfer/import.ts';
import { AppError, errorMessage, hasStatus } from '#lib/utils/errors.ts';
import { normalizeUrl } from '#lib/utils/safe-url.ts';

interface Stored {
	id: string;
	version: number;
	createdAt: string;
	updatedAt: string;
	/** Kdy se záznam přesunul do koše. */
	deletedAt: string | null;
	/** Data se nepodařilo ověřit: poškozená, nebo podvržená. */
	broken: boolean;
}

interface NoteData {
	title: string;
	content: string;
}

interface CategoryData {
	name: string;
	color: string;
}

export type Credential = Stored & CredentialMeta & { categoryIds: string[]; secret: string };
export type Note = Stored & NoteData;
export type Category = Stored & CategoryData;
/** Celý čitelný obsah záznamu. „Má kódy“ se odvozuje z klíče. */
type CredentialData = Omit<CredentialMeta, 'hasTotp'> & CredentialSecret;
export type CredentialInput = Omit<CredentialData, 'history'> & { categoryIds: string[] };

export interface SentShare {
	id: number;
	credentialId: string;
	recipient: PublicUser;
	createdAt: string;
}

export interface ReceivedShare extends CredentialMeta {
	id: number;
	sender: string;
	updatedAt: string;
	/** changed-key: odesílatel má jiný klíč než dřív. invalid: podpis nebo data nesedí. */
	problem?: 'changed-key' | 'invalid';
	raw: ApiReceivedShare;
}

/** Víc najednou server nepřijme. */
const IMPORT_BATCH = 100;
const IMPORT_BATCH_CHARS = 1_500_000;
const MAX_META_CHARS = 64_000;
const MAX_SECRET_CHARS = 400_000;
/** Server záznamy z koše maže po stejné době. */
export const TRASH_DAYS = 30;

const secretContext = (id: string) => ['credential', id, 'secret'] as const;

function changedKey(username: string): AppError {
	return new AppError(
		`Uživatel ${username} má jiný klíč než dříve. Ověřte si ho s ním, nebo sdílení zrušte.`
	);
}

/** Dešifrovaný obsah trezoru. Existuje jen v paměti odemčené aplikace. */
class Vault {
	#allCredentials = $state.raw<Credential[]>([]);
	#allNotes = $state.raw<Note[]>([]);
	credentials = $derived(this.#allCredentials.filter((item) => !item.deletedAt));
	notes = $derived(this.#allNotes.filter((item) => !item.deletedAt));
	trashedCredentials = $derived(this.#allCredentials.filter((item) => item.deletedAt));
	trashedNotes = $derived(this.#allNotes.filter((item) => item.deletedAt));
	categories = $state.raw<Category[]>([]);
	sent = $state.raw<SentShare[]>([]);
	received = $state.raw<ReceivedShare[]>([]);
	loaded = $state(false);
	loading = $state(false);
	error = $state('');

	constructor() {
		session.onLock(() => {
			this.#allCredentials = [];
			this.#allNotes = [];
			this.categories = [];
			this.sent = [];
			this.received = [];
			this.loaded = false;
			this.loading = false;
			this.error = '';
		});
	}

	async load() {
		if (this.loading) return;
		const keys = session.keys;
		this.loading = true;
		this.error = '';
		try {
			const [credentials, notes, categories, shares] = await Promise.all([
				api.credentials.listCredentials(),
				api.notes.listNotes(),
				api.categories.listCategories(),
				api.shares.listShares(),
				contacts.load()
			]);
			const [openCredentials, openNotes, openCategories, received] = await Promise.all([
				Promise.all(credentials.data.map((item) => this.#openCredential(keys, item))),
				Promise.all(notes.data.map((item) => this.#openNote(keys, item))),
				Promise.all(categories.data.map((item) => this.#openCategory(keys, item))),
				this.#openReceived(keys, shares.data.received)
			]);
			if (!session.isCurrent(keys)) return;
			this.#allCredentials = openCredentials;
			this.#allNotes = openNotes;
			this.categories = openCategories;
			this.received = received;
			this.sent = shares.data.sent.map((share) => ({
				id: share.id,
				credentialId: share.credential_id,
				recipient: share.recipient,
				createdAt: share.created_at
			}));
			this.loaded = true;
		} catch (error) {
			console.error('Loading the vault failed:', error);
			if (session.isCurrent(keys)) {
				this.error = errorMessage(error, 'Nepodařilo se načíst trezor');
			}
		} finally {
			if (session.isCurrent(keys)) this.loading = false;
		}
	}

	// Hesla

	async addCredential(input: CredentialInput) {
		const keys = session.keys;
		const id = crypto.randomUUID();
		const { data } = await api.credentials.createCredential({
			id,
			...(await sealCredential(keys, id, { ...input, history: [] })),
			category_ids: input.categoryIds
		});
		const credential = await this.#openCredential(keys, data);
		if (session.isCurrent(keys)) this.#allCredentials = [...this.#allCredentials, credential];
	}

	/**
	 * Změní jen uvedené části, zbytek záznamu zůstane. Nahrazené heslo se uloží do historie.
	 * Kopie pro příjemce se mění ve stejném požadavku.
	 */
	async updateCredential(
		credential: Credential,
		changes: Partial<CredentialInput & Pick<CredentialSecret, 'history'>>
	) {
		const keys = session.keys;
		const old = await this.openSecret(credential);
		const next = { ...credential, ...old, ...changes };
		if (!changes.history) next.history = keepOldPassword(old, next.password, new Date());

		const shares = await Promise.all(
			this.sharesOf(credential.id).map(async ({ recipient }) => ({
				recipient_user_id: recipient.id,
				...(await this.#sealShare(keys, credential.id, next, recipient))
			}))
		);
		const { data } = await this.#reloadWhenStale(
			api.credentials.updateCredential(credential.id, {
				version: credential.version,
				...(await sealCredential(keys, credential.id, next)),
				category_ids: next.categoryIds,
				shares
			})
		);
		const updated = await this.#openCredential(keys, data);
		if (session.isCurrent(keys)) this.#allCredentials = replace(this.#allCredentials, updated);
	}

	async openSecret({ id, secret }: Credential): Promise<CredentialSecret> {
		return readSecret(await openJson(session.keys.vaultKey, secret, secretContext(id)));
	}

	/** Tajná část vlastního i sdíleného záznamu. */
	open(entry: Entry): Promise<CredentialSecret> {
		return entry.kind === 'own' ? this.openSecret(entry.item) : this.openShared(entry.item);
	}

	// Koš

	async trashCredential(item: Credential) {
		const { data } = await api.credentials.trashCredential(item.id);
		this.#allCredentials = replace(this.#allCredentials, moved(item, data));
	}

	async restoreCredential(item: Credential) {
		const { data } = await api.credentials.restoreCredential(item.id);
		this.#allCredentials = replace(this.#allCredentials, moved(item, data));
	}

	async trashNote(note: Note) {
		const { data } = await api.notes.trashNote(note.id);
		this.#allNotes = replace(this.#allNotes, moved(note, data));
	}

	async restoreNote(note: Note) {
		const { data } = await api.notes.restoreNote(note.id);
		this.#allNotes = replace(this.#allNotes, moved(note, data));
	}

	async deleteCredentialForever(id: string) {
		await api.credentials.deleteCredential(id);
		this.#allCredentials = without(this.#allCredentials, id);
		this.sent = this.sent.filter((share) => share.credentialId !== id);
	}

	async deleteNoteForever(id: string) {
		await api.notes.deleteNote(id);
		this.#allNotes = without(this.#allNotes, id);
	}

	async emptyTrash() {
		const keys = session.keys;
		await api.trash.emptyTrash();
		// Jiná karta mohla mezitím něco přidat nebo obnovit, proto se trezor načte znovu
		if (session.isCurrent(keys)) await this.load();
	}

	// Sdílení

	sharesOf(credentialId: string): SentShare[] {
		return this.sent.filter((share) => share.credentialId === credentialId);
	}

	async findUser(username: string): Promise<PublicUser> {
		username = username.trim().toLowerCase();
		try {
			const { data } = await api.users.lookupUser({ username });
			// Server nesmí tiše vrátit někoho jiného
			if (data.username !== username) throw new AppError('Server vrátil jiného uživatele');
			return data;
		} catch (error) {
			if (hasStatus(error, 404)) throw new AppError('Uživatel s tímto jménem neexistuje');
			throw error;
		}
	}

	async share(credential: Credential, recipient: PublicUser) {
		const keys = session.keys;
		const input = { ...credential, ...(await this.openSecret(credential)) };
		const sealed = await this.#sealShare(keys, credential.id, input, recipient);
		const { data } = await this.#reloadWhenStale(
			api.shares.createShare({
				credential_id: credential.id,
				credential_version: credential.version,
				recipient_user_id: recipient.id,
				...sealed
			})
		);
		const share = {
			id: data.id,
			credentialId: data.credential_id,
			recipient,
			createdAt: data.created_at
		};
		if (session.isCurrent(keys)) this.sent = [...this.sent, share];
	}

	async removeShare(id: number) {
		await api.shares.deleteShare(id);
		this.sent = this.sent.filter((share) => share.id !== id);
		this.received = this.received.filter((share) => share.id !== id);
	}

	async openShared({ raw }: ReceivedShare): Promise<CredentialSecret> {
		const { identity } = session.keys;
		return readSecret(await openShare(raw, raw.credential_id, raw.sender, identity));
	}

	// Poznámky

	async addNote(note: NoteData) {
		const keys = session.keys;
		const id = crypto.randomUUID();
		const { data } = await api.notes.createNote({ id, data: await sealNote(keys, id, note) });
		const opened = await this.#openNote(keys, data);
		if (session.isCurrent(keys)) this.#allNotes = [...this.#allNotes, opened];
	}

	async updateNote({ id, version }: Note, note: NoteData) {
		const keys = session.keys;
		const { data } = await this.#reloadWhenStale(
			api.notes.updateNote(id, { version, data: await sealNote(keys, id, note) })
		);
		const opened = await this.#openNote(keys, data);
		if (session.isCurrent(keys)) this.#allNotes = replace(this.#allNotes, opened);
	}

	// Kategorie

	async addCategory(category: CategoryData) {
		const keys = session.keys;
		this.#checkCategoryName(category.name);
		const id = crypto.randomUUID();
		const { data } = await api.categories.createCategory({
			id,
			data: await sealCategory(keys, id, category)
		});
		const opened = await this.#openCategory(keys, data);
		if (session.isCurrent(keys)) this.categories = [...this.categories, opened];
	}

	async updateCategory({ id, version }: Category, category: CategoryData) {
		const keys = session.keys;
		this.#checkCategoryName(category.name, id);
		const { data } = await this.#reloadWhenStale(
			api.categories.updateCategory(id, { version, data: await sealCategory(keys, id, category) })
		);
		const opened = await this.#openCategory(keys, data);
		if (session.isCurrent(keys)) this.categories = replace(this.categories, opened);
	}

	async deleteCategory(id: string) {
		await api.categories.deleteCategory(id);
		this.categories = without(this.categories, id);
		this.#allCredentials = this.#allCredentials.map((credential) => ({
			...credential,
			categoryIds: credential.categoryIds.filter((categoryId) => categoryId !== id)
		}));
	}

	// Přenos dat

	/** Celý vlastní obsah v čitelné podobě. Poškozené záznamy a hesla od jiných v něm nejsou. */
	async toPlain(): Promise<PlainVault> {
		const names = new Map(this.categories.map(({ id, name }) => [id, name]));
		return {
			credentials: await Promise.all(
				this.credentials
					.filter((item) => !item.broken)
					.map(async (item) => ({
						title: item.title,
						username: item.username,
						urls: item.urls,
						...(await this.openSecret(item)),
						favorite: contacts.isFavorite(item.id),
						categories: item.categoryIds.flatMap((id) => names.get(id) ?? [])
					}))
			),
			notes: this.notes
				.filter((note) => !note.broken)
				.map(({ title, content }) => ({ title, content })),
			categories: this.categories
				.filter((category) => !category.broken)
				.map(({ name, color }) => ({ name, color }))
		};
	}

	/** Vynechá, co už v trezoru je, takže stejný soubor lze nahrát i podruhé. */
	async withoutDuplicates(data: PlainVault): Promise<PlainVault> {
		const own = await this.toPlain();
		const credentialKey = (item: PlainCredential) =>
			JSON.stringify([
				item.title.trim(),
				item.username.trim(),
				item.urls,
				item.password,
				item.notes,
				item.totp,
				item.fields.map(({ label, value }) => [label, value])
			]);
		const noteKey = (note: NoteData) => JSON.stringify([note.title.trim(), note.content]);
		return {
			credentials: unique(data.credentials, own.credentials, credentialKey),
			notes: unique(data.notes, own.notes, noteKey),
			categories: unique(data.categories, own.categories, ({ name }) => categoryKey(name))
		};
	}

	async importPlain(data: PlainVault, onProgress: (done: number) => void) {
		const keys = session.keys;
		let done = 0;
		try {
			for (const { name, color } of data.categories) await this.addCategory({ name, color });
			const ids = new Map(this.categories.map(({ id, name }) => [categoryKey(name), id]));

			const favorites: string[] = [];
			let batch: CredentialCreate[] = [];
			let chars = 0;
			const send = async () => {
				if (!batch.length) return;
				await api.credentials.importCredentials({ items: batch });
				onProgress((done += batch.length));
				batch = [];
				chars = 0;
			};
			for (const item of data.credentials) {
				const id = crypto.randomUUID();
				const sealed = await sealCredential(keys, id, { ...item, shareExtras: false });
				const size = sealed.meta.length + sealed.secret.length;
				if (batch.length === IMPORT_BATCH || chars + size > IMPORT_BATCH_CHARS) await send();
				const category_ids = item.categories.flatMap((name) => ids.get(categoryKey(name)) ?? []);
				batch.push({ id, category_ids, ...sealed });
				chars += size;
				if (item.favorite) favorites.push(id);
			}
			await send();
			for (const note of data.notes) {
				await this.addNote(note);
				onProgress(++done);
			}
			if (favorites.length) await contacts.setFavorite(favorites, true);
		} finally {
			// I po chybě uprostřed ukáže, co se stihlo uložit
			if (session.isCurrent(keys)) await this.load();
		}
	}

	/** Server názvy nevidí, takže duplicity hlídá prohlížeč. */
	#checkCategoryName(name: string, ownId?: string) {
		const wanted = categoryKey(name);
		const taken = this.categories.some(
			(category) => category.id !== ownId && categoryKey(category.name) === wanted
		);
		if (taken) throw new AppError('Kategorie s tímto názvem už existuje');
	}

	async #reloadWhenStale<T>(request: Promise<T>): Promise<T> {
		try {
			return await request;
		} catch (error) {
			if (hasStatus(error, 409) || hasStatus(error, 404)) await this.load();
			throw error;
		}
	}

	async #sealShare(keys: Keys, id: string, input: CredentialData, recipient: PublicUser) {
		const trust = await contacts.trust(recipient);
		if (trust === 'changed') throw changedKey(recipient.username);
		if (trust === 'new') await contacts.remember([recipient]);
		return sealShare(toShared(input), id, keys.identity, recipient);
	}

	async #openCredential({ vaultKey }: Keys, item: ApiCredential): Promise<Credential> {
		const data = await tryOpen<unknown>(vaultKey, item.meta, ['credential', item.id, 'meta']);
		return {
			...stored(item, !data),
			...readMeta(data ?? { title: 'Poškozený záznam' }),
			categoryIds: item.category_ids,
			secret: item.secret
		};
	}

	async #openNote({ vaultKey }: Keys, item: ApiNote): Promise<Note> {
		const data = await tryOpen<NoteData>(vaultKey, item.data, ['note', item.id]);
		return { ...stored(item, !data), ...(data ?? { title: 'Poškozený záznam', content: '' }) };
	}

	async #openCategory({ vaultKey }: Keys, item: ApiItem): Promise<Category> {
		const data = await tryOpen<CategoryData>(vaultKey, item.data, ['category', item.id]);
		return { ...stored(item, !data), ...(data ?? { name: 'Poškozený záznam', color: '' }) };
	}

	async #openReceived(keys: Keys, shares: ApiReceivedShare[]): Promise<ReceivedShare[]> {
		const firstSeen: Record<string, PublicUser> = {};
		const opened = await Promise.all(
			shares.map(async (raw): Promise<ReceivedShare> => {
				const base = {
					id: raw.id,
					sender: raw.sender.username,
					updatedAt: raw.updated_at,
					raw,
					...readMeta({ title: 'Nedostupné heslo' })
				};
				const trust = await contacts.trust(raw.sender);
				if (trust === 'changed') return { ...base, problem: 'changed-key' };
				try {
					const value = await openShare(raw, raw.credential_id, raw.sender, keys.identity);
					if (trust === 'new') firstSeen[raw.sender.username] = raw.sender;
					return { ...base, ...readMeta(value) };
				} catch {
					return { ...base, problem: 'invalid' };
				}
			})
		);
		const people = Object.values(firstSeen);
		if (people.length) await contacts.remember(people);
		return opened;
	}
}

async function tryOpen<T>(
	key: CryptoKey,
	envelope: string,
	context: Parameters<typeof openJson>[2]
): Promise<T | null> {
	try {
		return await openJson<T>(key, envelope, context);
	} catch {
		return null;
	}
}

const stored = (
	item: {
		id: string;
		version: number;
		created_at: string;
		updated_at: string;
		deleted_at?: string | null;
	},
	broken: boolean
): Stored => ({
	id: item.id,
	version: item.version,
	createdAt: item.created_at,
	updatedAt: item.updated_at,
	deletedAt: item.deleted_at ?? null,
	broken
});

/** Přesun do koše a zpět mění jen verzi a datum, obsah se znovu nedešifruje. */
const moved = <T extends Stored>(item: T, data: ApiCredential | ApiNote): T => ({
	...item,
	...stored(data, item.broken)
});

function toMeta(input: CredentialData): CredentialMeta {
	return {
		title: input.title.trim(),
		username: input.username.trim(),
		urls: input.urls.flatMap((url) => normalizeUrl(url) ?? []),
		hasTotp: input.totp.trim() !== '',
		shareExtras: input.shareExtras
	};
}

function toExtras(input: CredentialData) {
	const totp = input.totp.trim();
	if (totp && !parseTotp(totp)) {
		throw new AppError(
			'Klíč pro ověřovací kódy není platný. Zkopírujte ho z webu znovu, nebo načtěte QR kód.'
		);
	}
	const fields = input.fields
		.map((field) => ({ ...field, label: field.label.trim() }))
		.filter(({ label, value }) => label || value);
	return { notes: input.notes, fields, totp };
}

/** Co dostane příjemce. Historie hesel zůstává vždy jen vlastníkovi. */
function toShared(input: CredentialData) {
	const { title, username, urls } = toMeta(input);
	const extras = input.shareExtras ? toExtras(input) : {};
	const hasTotp = input.shareExtras && input.totp.trim() !== '';
	return { title, username, urls, hasTotp, password: input.password, ...extras };
}

async function sealCredential({ vaultKey }: Keys, id: string, input: CredentialData) {
	const { password, history } = input;
	const [meta, secret] = await Promise.all([
		sealJson(vaultKey, toMeta(input), ['credential', id, 'meta']),
		sealJson(vaultKey, { password, history, ...toExtras(input) }, secretContext(id))
	]);
	if (meta.length > MAX_META_CHARS || secret.length > MAX_SECRET_CHARS) {
		throw new AppError(
			`Záznam „${input.title}“ je příliš velký. Dlouhý text uložte jako poznámku.`
		);
	}
	return { meta, secret };
}

const sealNote = ({ vaultKey }: Keys, id: string, note: NoteData) =>
	sealJson(vaultKey, { title: note.title.trim(), content: note.content }, ['note', id]);

const sealCategory = ({ vaultKey }: Keys, id: string, category: CategoryData) =>
	sealJson(vaultKey, { name: category.name.trim(), color: category.color }, ['category', id]);

const categoryKey = (name: string) => name.trim().toLocaleLowerCase('cs');

function unique<T>(items: T[], existing: T[], key: (item: T) => string): T[] {
	const taken = new Set(existing.map(key));
	const keys = items.map(key);
	return items.filter((_, i) => !taken.has(keys[i]) && keys.indexOf(keys[i]) === i);
}

const replace = <T extends { id: string }>(items: T[], item: T) =>
	items.map((current) => (current.id === item.id ? item : current));

const without = <T extends { id: string }>(items: T[], id: string) =>
	items.filter((item) => item.id !== id);

export const vault = new Vault();
