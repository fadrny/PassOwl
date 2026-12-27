import { api, setUnauthorizedHandler } from '#lib/services/api-client.ts';
import type { Token, User } from '#lib/services/api.ts';
import { randomBytes } from '#lib/crypto/encoding.ts';
import { importKey, open, openJson, seal, sealJson } from '#lib/crypto/envelope.ts';
import {
	type Identity,
	type StoredIdentity,
	generateIdentity,
	importIdentity
} from '#lib/crypto/identity.ts';
import { type KdfParams, derivePasswordKeys, newKdfParams } from '#lib/crypto/kdf.ts';
import { AppError, hasStatus } from '#lib/utils/errors.ts';

export const IDLE_LIMIT_MS = 15 * 60_000;
export const WARNING_MS = 60_000;
const RENEW_BEFORE_MS = 5 * 60_000;
const USERNAME_KEY = 'passowl:username';
const WRONG_PASSWORD = 'Nesprávné hlavní heslo';
const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchstart'];

export interface Keys {
	vaultKey: CryptoKey;
	identity: Identity & { username: string };
}

/**
 * Jediné místo, které drží přihlášení a klíče. Vše je jen v paměti: obnovení stránky, nová karta
 * i zamčení klíče zahodí a je potřeba znovu zadat hlavní heslo.
 */
class Session {
	status = $state<'anonymous' | 'locked' | 'unlocked'>('anonymous');
	username = $state('');
	user = $state.raw<User | null>(null);
	/** Sekundy do zamčení kvůli nečinnosti, 0 mimo poslední minutu. */
	secondsToLock = $state(0);

	#keys: Keys | null = null;
	#token = '';
	#tokenIssued = 0;
	#tokenExpires = 0;
	#lastActivity = 0;
	#renewing = false;
	#timer: ReturnType<typeof setInterval> | undefined;
	#lockListeners = new Set<() => void>();

	constructor() {
		if (typeof window === 'undefined') return;
		setUnauthorizedHandler(() => this.lock());
		const username = sessionStorage.getItem(USERNAME_KEY);
		if (username) {
			this.username = username;
			this.status = 'locked';
		}
	}

	get isAdmin(): boolean {
		return this.user?.roles?.some((role) => role.name === 'admin') ?? false;
	}

	get authorization(): string {
		return `Bearer ${this.#token}`;
	}

	get keys(): Keys {
		if (!this.#keys) throw new AppError('Trezor je zamčený');
		return this.#keys;
	}

	/** Dlouhá operace může doběhnout až po zamčení. Její výsledek se pak musí zahodit. */
	isCurrent(keys: Keys): boolean {
		return this.#keys === keys;
	}

	onLock(listener: () => void) {
		this.#lockListeners.add(listener);
	}

	async register(username: string, password: string) {
		username = username.trim().toLowerCase();
		const params = newKdfParams();
		const [{ authKey, wrapKey }, stored] = await Promise.all([
			derivePasswordKeys(password, params),
			generateIdentity()
		]);
		const rawVaultKey = randomBytes(32);
		const vaultKey = await importKey(rawVaultKey);
		await api.auth.register({
			username,
			auth_key: authKey,
			...params,
			wrapped_vault_key: await seal(wrapKey, rawVaultKey, ['vault-key', username]),
			encryption_public_key: stored.encryption_public_key,
			signing_public_key: stored.signing_public_key,
			encrypted_private_keys: await sealJson(vaultKey, stored, ['identity', username]),
			contacts: await sealJson(vaultKey, {}, ['contacts', username])
		});
	}

	/** Přihlášení i odemčení, obojí ověřuje hlavní heslo na serveru. */
	async login(username: string, password: string) {
		username = username.trim().toLowerCase();
		const { response, rawVaultKey } = await this.#authenticate(
			username,
			password,
			'Nesprávné uživatelské jméno nebo heslo'
		);
		const { keys, user } = response;
		const vaultKey = await importKey(rawVaultKey);
		const stored = await openJson<StoredIdentity>(vaultKey, keys.encrypted_private_keys, [
			'identity',
			username
		]);
		if (
			stored.encryption_public_key !== keys.encryption_public_key ||
			stored.signing_public_key !== keys.signing_public_key
		) {
			throw new AppError('Server vrátil cizí klíče pro sdílení. Přihlášení bylo zastaveno.');
		}

		this.#keys = { vaultKey, identity: { username, ...(await importIdentity(stored)) } };
		this.#setToken(response);
		this.user = user;
		this.username = username;
		sessionStorage.setItem(USERNAME_KEY, username);
		this.status = 'unlocked';
		this.#startWatching();
	}

	/** Přebalí klíč trezoru novým heslem. Data se nemění a ostatní přihlášení skončí. */
	async changePassword(current: string, next: string) {
		const keys = this.keys;
		const { username } = this;
		const { authKey, rawVaultKey } = await this.#authenticate(username, current, WRONG_PASSWORD);
		const params = newKdfParams();
		const derived = await derivePasswordKeys(next, params);
		const { data } = await api.users.changePassword({
			current_auth_key: authKey,
			auth_key: derived.authKey,
			...params,
			wrapped_vault_key: await seal(derived.wrapKey, rawVaultKey, ['vault-key', username])
		});
		if (this.isCurrent(keys)) this.#setToken(data);
	}

	async deleteAccount(password: string) {
		// Heslo se ověří dřív, než se cokoli smaže
		const { authKey } = await this.#authenticate(this.username, password, WRONG_PASSWORD);
		if (this.user?.avatar_url) {
			const response = await fetch('/api/upload-avatar', {
				method: 'DELETE',
				headers: { Authorization: this.authorization }
			});
			if (!response.ok) throw new AppError('Nepodařilo se smazat obrázek, účet zůstal zachován');
		}
		await api.users.deleteAccount({ auth_key: authKey });
		this.logout();
	}

	/** Zneplatní přihlášení na všech zařízeních včetně tohoto. */
	async logoutEverywhere() {
		await api.auth.logoutEverywhere();
		this.logout();
	}

	async #authenticate(username: string, password: string, wrongPassword: string) {
		const params = (await api.auth.getKdfParams({ username })).data as KdfParams;
		const { authKey, wrapKey } = await derivePasswordKeys(password, params);
		try {
			const response = (await api.auth.login({ username, auth_key: authKey })).data;
			const rawVaultKey = await open(wrapKey, response.keys.wrapped_vault_key, [
				'vault-key',
				username
			]);
			return { response, authKey, rawVaultKey };
		} catch (error) {
			if (hasStatus(error, 401)) throw new AppError(wrongPassword);
			throw error;
		}
	}

	/** Zahodí klíče a data. Jméno zůstává, takže stačí znovu zadat heslo. */
	lock() {
		if (this.status !== 'unlocked') return;
		this.#clear();
		this.status = 'locked';
	}

	logout() {
		this.#clear();
		sessionStorage.removeItem(USERNAME_KEY);
		this.username = '';
		this.status = 'anonymous';
	}

	setAvatar(url: string) {
		if (this.user) this.user = { ...this.user, avatar_url: url };
	}

	#setToken(token: Token) {
		this.#token = token.access_token;
		this.#tokenIssued = Date.now();
		this.#tokenExpires = this.#tokenIssued + token.expires_in * 1000;
		api.setSecurityData(token.access_token);
	}

	#clear() {
		clearInterval(this.#timer);
		for (const name of ACTIVITY_EVENTS) window.removeEventListener(name, this.#onActivity, true);
		document.removeEventListener('visibilitychange', this.#tick);
		window.removeEventListener('pageshow', this.#tick);
		this.#keys = null;
		this.#token = '';
		api.setSecurityData(null);
		this.user = null;
		this.secondsToLock = 0;
		for (const listener of this.#lockListeners) listener();
	}

	#startWatching() {
		clearInterval(this.#timer);
		this.#lastActivity = Date.now();
		this.#timer = setInterval(this.#tick, 1000);
		for (const name of ACTIVITY_EVENTS) {
			window.addEventListener(name, this.#onActivity, { capture: true, passive: true });
		}
		// Prohlížeč časovače na pozadí a při uspání zastavuje, po návratu se kontroluje hned
		document.addEventListener('visibilitychange', this.#tick);
		window.addEventListener('pageshow', this.#tick);
	}

	#onActivity = () => {
		// První kliknutí po uspání počítače nesmí relaci prodloužit
		this.#tick();
		if (this.status !== 'unlocked') return;
		this.#lastActivity = Date.now();
		this.secondsToLock = 0;
	};

	#tick = () => {
		const now = Date.now();
		const remaining = this.#lastActivity + IDLE_LIMIT_MS - now;
		if (remaining <= 0 || now >= this.#tokenExpires) {
			this.lock();
			return;
		}
		this.secondsToLock = remaining <= WARNING_MS ? Math.ceil(remaining / 1000) : 0;

		const activeSinceIssue = this.#lastActivity > this.#tokenIssued;
		if (activeSinceIssue && this.#tokenExpires - now < RENEW_BEFORE_MS) this.#renew();
	};

	async #renew() {
		if (this.#renewing) return;
		this.#renewing = true;
		const keys = this.#keys;
		try {
			const token = (await api.auth.renew()).data;
			if (keys && this.isCurrent(keys)) this.#setToken(token);
		} catch {
			// Výpadek sítě: další pokus za chvíli, 401 zamyká samo
		} finally {
			setTimeout(() => (this.#renewing = false), 10_000);
		}
	}
}

export const session = new Session();
