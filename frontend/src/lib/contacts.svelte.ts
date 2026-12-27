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
export type PublicUser = PublicKeys & { id: number; username: string };

/**
 * Zapamatované klíče lidí, se kterými uživatel sdílí. Server, který by podstrčil vlastní klíč,
 * se prozradí změnou kódu. Seznam je zašifrovaný a server ho nevidí.
 */
class Contacts {
	book = $state.raw<Book>({});
	#version = 0;

	constructor() {
		session.onLock(() => {
			this.book = {};
			this.#version = 0;
		});
	}

	async load() {
		const keys = session.keys;
		const { contacts, version } = (await api.users.getContacts()).data;
		const book = await openJson<Book>(keys.vaultKey, contacts, this.#context());
		if (!session.isCurrent(keys)) return;
		this.book = book;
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
	async remember(people: PublicUser[]) {
		const codes = await Promise.all(
			people.map(async (person) => [person.username, await this.code(person)] as const)
		);
		await this.#change((book) => {
			for (const [username, code] of codes) {
				if (!Object.hasOwn(book, username)) {
					book[username] = { code, verified: false, since: new Date().toISOString() };
				}
			}
		});
	}

	/** Uživatel kód ověřil. Slouží i k přijetí změněného klíče. */
	async verify(username: string, code: string) {
		await this.#change((book) => {
			book[username] = { code, verified: true, since: new Date().toISOString() };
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

	async #change(update: (book: Book) => void) {
		for (let attempt = 0; ; attempt++) {
			const keys = session.keys;
			const book = structuredClone(this.book);
			update(book);
			const contacts = await sealJson(keys.vaultKey, book, this.#context());
			try {
				const { version } = (await api.users.updateContacts({ contacts, version: this.#version }))
					.data;
				if (session.isCurrent(keys)) {
					this.book = book;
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
