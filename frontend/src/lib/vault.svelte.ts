import { type PublicUser, contacts } from '#lib/contacts.svelte.ts';
import { openJson, sealJson } from '#lib/crypto/envelope.ts';
import { openShare, sealShare } from '#lib/crypto/sharing.ts';
import { api } from '#lib/services/api-client.ts';
import type {
	Credential as ApiCredential,
	Item as ApiItem,
	ReceivedShare as ApiReceivedShare
} from '#lib/services/api.ts';
import { type Keys, session } from '#lib/session.svelte.ts';
import type { PlainVault } from '#lib/transfer/import.ts';
import { AppError, errorMessage, hasStatus } from '#lib/utils/errors.ts';
import { normalizeUrl } from '#lib/utils/safe-url.ts';

interface Stored {
	id: string;
	version: number;
	createdAt: string;
	updatedAt: string;
	/** Data se nepodařilo ověřit: poškozená, nebo podvržená. */
	broken: boolean;
}

interface CredentialMeta {
	title: string;
	username: string;
	url: string;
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
export type CredentialInput = CredentialMeta & { password: string; categoryIds: string[] };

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

type SharedValue = CredentialMeta & { password: string };

/** Víc záznamů najednou server nepřijme. */
const IMPORT_BATCH = 100;

const secretContext = (id: string) => ['credential', id, 'secret'] as const;

function changedKey(username: string): AppError {
	return new AppError(
		`Uživatel ${username} má jiný klíč než dříve. Ověřte si ho s ním, nebo sdílení zrušte.`
	);
}

/** Dešifrovaný obsah trezoru. Existuje jen v paměti odemčené aplikace. */
class Vault {
	credentials = $state.raw<Credential[]>([]);
	notes = $state.raw<Note[]>([]);
	categories = $state.raw<Category[]>([]);
	sent = $state.raw<SentShare[]>([]);
	received = $state.raw<ReceivedShare[]>([]);
	loaded = $state(false);
	loading = $state(false);
	error = $state('');

	constructor() {
		session.onLock(() => {
			this.credentials = [];
			this.notes = [];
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
			this.credentials = openCredentials;
			this.notes = openNotes;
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
			...(await this.#sealCredential(keys, id, input)),
			category_ids: input.categoryIds
		});
		const credential = await this.#openCredential(keys, data);
		if (session.isCurrent(keys)) this.credentials = [...this.credentials, credential];
	}

	/** Prázdné heslo ponechá stávající. Kopie pro příjemce se mění ve stejném požadavku. */
	async updateCredential(credential: Credential, input: CredentialInput) {
		const keys = session.keys;
		const password = input.password || (await this.revealPassword(credential));
		const complete = { ...input, password };
		const shares = await Promise.all(
			this.sharesOf(credential.id).map(async ({ recipient }) => ({
				recipient_user_id: recipient.id,
				...(await this.#sealShare(keys, credential.id, complete, recipient))
			}))
		);
		const { data } = await this.#reloadWhenStale(
			api.credentials.updateCredential(credential.id, {
				version: credential.version,
				...(await this.#sealCredential(keys, credential.id, complete)),
				category_ids: input.categoryIds,
				shares
			})
		);
		const updated = await this.#openCredential(keys, data);
		if (session.isCurrent(keys)) this.credentials = replace(this.credentials, updated);
	}

	async deleteCredential(id: string) {
		await api.credentials.deleteCredential(id);
		this.credentials = without(this.credentials, id);
		this.sent = this.sent.filter((share) => share.credentialId !== id);
	}

	async revealPassword({ id, secret }: Credential): Promise<string> {
		const { password } = await openJson<{ password: string }>(
			session.keys.vaultKey,
			secret,
			secretContext(id)
		);
		return password;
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
		const input = { ...credential, password: await this.revealPassword(credential) };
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

	async revealShared({ raw }: ReceivedShare): Promise<string> {
		const { identity } = session.keys;
		return (await openShare<SharedValue>(raw, raw.credential_id, raw.sender, identity)).password;
	}

	// Poznámky

	async addNote(note: NoteData) {
		const keys = session.keys;
		const id = crypto.randomUUID();
		const { data } = await api.notes.createNote({ id, data: await sealNote(keys, id, note) });
		const opened = await this.#openNote(keys, data);
		if (session.isCurrent(keys)) this.notes = [...this.notes, opened];
	}

	async updateNote({ id, version }: Note, note: NoteData) {
		const keys = session.keys;
		const { data } = await this.#reloadWhenStale(
			api.notes.updateNote(id, { version, data: await sealNote(keys, id, note) })
		);
		const opened = await this.#openNote(keys, data);
		if (session.isCurrent(keys)) this.notes = replace(this.notes, opened);
	}

	async deleteNote(id: string) {
		await api.notes.deleteNote(id);
		this.notes = without(this.notes, id);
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
		this.credentials = this.credentials.map((credential) => ({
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
						url: item.url,
						password: await this.revealPassword(item),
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
		const credentialKey = (item: PlainVault['credentials'][number]) =>
			JSON.stringify([item.title.trim(), item.username.trim(), item.url, item.password]);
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

			for (let start = 0; start < data.credentials.length; start += IMPORT_BATCH) {
				const batch = data.credentials.slice(start, start + IMPORT_BATCH);
				const items = await Promise.all(
					batch.map(async (item) => {
						const id = crypto.randomUUID();
						const category_ids = item.categories.flatMap(
							(name) => ids.get(categoryKey(name)) ?? []
						);
						return { id, category_ids, ...(await this.#sealCredential(keys, id, item)) };
					})
				);
				await api.credentials.importCredentials({ items });
				onProgress((done += batch.length));
			}
			for (const note of data.notes) {
				await this.addNote(note);
				onProgress(++done);
			}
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

	async #sealCredential({ vaultKey }: Keys, id: string, input: SharedValue) {
		const [meta, secret] = await Promise.all([
			sealJson(vaultKey, toMeta(input), ['credential', id, 'meta']),
			sealJson(vaultKey, { password: input.password }, secretContext(id))
		]);
		return { meta, secret };
	}

	async #sealShare(keys: Keys, id: string, input: SharedValue, recipient: PublicUser) {
		const trust = await contacts.trust(recipient);
		if (trust === 'changed') throw changedKey(recipient.username);
		if (trust === 'new') await contacts.remember([recipient]);
		const value: SharedValue = { ...toMeta(input), password: input.password };
		return sealShare(value, id, keys.identity, recipient);
	}

	async #openCredential({ vaultKey }: Keys, item: ApiCredential): Promise<Credential> {
		const data = await tryOpen<CredentialMeta>(vaultKey, item.meta, [
			'credential',
			item.id,
			'meta'
		]);
		return {
			...stored(item, !data),
			...(data ?? { title: 'Poškozený záznam', username: '', url: '' }),
			categoryIds: item.category_ids,
			secret: item.secret
		};
	}

	async #openNote({ vaultKey }: Keys, item: ApiItem): Promise<Note> {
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
					title: 'Nedostupné heslo',
					username: '',
					url: ''
				};
				const trust = await contacts.trust(raw.sender);
				if (trust === 'changed') return { ...base, problem: 'changed-key' };
				try {
					const value = await openShare<SharedValue>(
						raw,
						raw.credential_id,
						raw.sender,
						keys.identity
					);
					if (trust === 'new') firstSeen[raw.sender.username] = raw.sender;
					return { ...base, ...toMeta(value) };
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
	item: { id: string; version: number; created_at: string; updated_at: string },
	broken: boolean
): Stored => ({
	id: item.id,
	version: item.version,
	createdAt: item.created_at,
	updatedAt: item.updated_at,
	broken
});

const toMeta = (input: CredentialMeta): CredentialMeta => ({
	title: input.title.trim(),
	username: input.username.trim(),
	url: normalizeUrl(input.url) ?? ''
});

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
