import { type PublicKeys, fingerprint } from '#lib/crypto/identity.ts';
import { openJson, sealJson } from '#lib/crypto/envelope.ts';
import { api } from '#lib/services/api-client.ts';
import { session } from '#lib/session.svelte.ts';
import { hasStatus } from '#lib/utils/errors.ts';

export interface Contact {
	/** Kód klíčů, které jsme u kontaktu viděli poprvé nebo které uživatel přijal. */
	code: string;
	/** Uživatel kód porovnal s kontaktem jinou cestou. */
	verified: boolean;
	since: string;
}

export type Trust = 'new' | 'known' | 'changed';
type Book = Record<string, Contact>;

interface Profile {
	v: 2;
	people: Book;
	/** Kdy si uživatel naposledy stáhl zálohu, pro připomínku na přehledu. */
	backupAt?: string;
	/** ID oblíbených hesel, vlastních i sdílených. Zvlášť, aby hvězdička neměnila záznam. */
	favorites?: string[];
}

/** Původní podoba byl samotný seznam lidí. Klíč „v“ jméno být nemůže, ta mají aspoň 3 znaky. */
const toProfile = (raw: Profile | Book): Profile =>
	'v' in raw ? (raw as Profile) : { v: 2, people: raw as Book };

export type PublicUser = PublicKeys & { id: number; username: string };

/**
 * Zapamatované klíče lidí, se kterými uživatel sdílí. Server, který by podstrčil vlastní klíč,
 * se prozradí změnou kódu. Seznam je zašifrovaný a server ho nevidí.
 */
class Contacts {
	#profile = $state.raw<Profile>({ v: 2, people: {} });
	#version = 0;
	#favorites = $derived(new Set(this.#profile.favorites));

	constructor() {
		session.onLock(() => {
			this.#profile = { v: 2, people: {} };
			this.#version = 0;
		});
	}

	get book(): Book {
		return this.#profile.people;
	}

	get backupAt(): string | undefined {
		return this.#profile.backupAt;
	}

	isFavorite(credentialId: string): boolean {
		return this.#favorites.has(credentialId);
	}

	async load() {
		const keys = session.keys;
		const { contacts, version } = (await api.users.getContacts()).data;
		const raw = await openJson<Profile | Book>(keys.vaultKey, contacts, this.#context());
		if (!session.isCurrent(keys)) return;
		this.#profile = toProfile(raw);
		this.#version = version;
	}

	async trust(person: PublicUser): Promise<Trust> {
		const known = this.#find(person.username);
		if (!known) return 'new';
		return known.code === (await fingerprint(person.username, person)) ? 'known' : 'changed';
	}

	isVerified(username: string): boolean {
		return this.#find(username)?.verified ?? false;
	}

	/** Zapamatuje si klíče nových kontaktů. Už známé záznamy nemění. */
	async remember(newPeople: PublicUser[]) {
		const codes = await Promise.all(
			newPeople.map(async (person) => [person.username, await this.code(person)] as const)
		);
		await this.#change(({ people: book }) => {
			for (const [username, code] of codes) {
				if (!Object.hasOwn(book, username)) {
					book[username] = { code, verified: false, since: new Date().toISOString() };
				}
			}
		});
	}

	/** Uživatel kód ověřil. Slouží i k přijetí změněného klíče. */
	async verify(username: string, code: string) {
		await this.#change(({ people: book }) => {
			book[username] = { code, verified: true, since: new Date().toISOString() };
		});
	}

	async rememberBackup() {
		await this.#change((profile) => {
			profile.backupAt = new Date().toISOString();
		});
	}

	async setFavorite(credentialIds: string[], favorite: boolean) {
		await this.#change((profile) => {
			const others = (profile.favorites ?? []).filter((id) => !credentialIds.includes(id));
			profile.favorites = favorite ? [...others, ...credentialIds] : others;
		});
	}

	code(person: PublicUser): Promise<string> {
		return fingerprint(person.username, person);
	}

	#find(username: string): Contact | undefined {
		return Object.hasOwn(this.book, username) ? this.book[username] : undefined;
	}

	#context() {
		return ['contacts', session.username] as const;
	}

	async #change(update: (profile: Profile) => void) {
		for (let attempt = 0; ; attempt++) {
			const keys = session.keys;
			const profile = structuredClone(this.#profile);
			update(profile);
			const contacts = await sealJson(keys.vaultKey, profile, this.#context());
			try {
				const { version } = (await api.users.updateContacts({ contacts, version: this.#version }))
					.data;
				if (session.isCurrent(keys)) {
					this.#profile = profile;
					this.#version = version;
				}
				return;
			} catch (error) {
				// Změna z jiné karty: načíst a zopakovat nad čerstvým seznamem
				if (!hasStatus(error, 409) || attempt >= 2) throw error;
				await this.load();
			}
		}
	}
}

export const contacts = new Contacts();
