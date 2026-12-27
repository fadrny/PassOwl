import { api, setUnauthorizedHandler } from '#lib/services/api-client.ts';
import type { Account, Session as ApiSession, Passkey, Token } from '#lib/services/api.ts';
import { type Bytes, randomBytes } from '#lib/crypto/encoding.ts';
import { importKey, open, openJson, seal, sealJson } from '#lib/crypto/envelope.ts';
import {
	type Identity,
	type StoredIdentity,
	generateIdentity,
	importIdentity
} from '#lib/crypto/identity.ts';
import { type KdfParams, derivePasswordKeys, newKdfParams } from '#lib/crypto/kdf.ts';
import { createPasskey, toBase64Url, usePasskey } from '#lib/passkey.ts';
import { deriveRecoveryKeys, newRecoveryCode } from '#lib/crypto/recovery.ts';
import { preferences } from '#lib/preferences.svelte.ts';
import { deviceName } from '#lib/utils/device-name.ts';
import { AppError, hasStatus } from '#lib/utils/errors.ts';

export const WARNING_MS = 60_000;
const RENEW_BEFORE_MS = 5 * 60_000;
const USERNAME_KEY = 'passowl:username';
const DEVICE_KEY = 'passowl:device:';
/** Toto zařízení se naposledy otevřelo přístupovým klíčem, zamčená obrazovka ho nabídne první. */
const PASSKEY_KEY = 'passowl:passkey';
const WRONG_PASSWORD = 'Nesprávné hlavní heslo';
const WRONG_LOGIN = 'Nesprávné uživatelské jméno nebo heslo';
const WRONG_RECOVERY_CODE =
	'Kód není úplný nebo je v něm překlep. Zkontrolujte ho skupinu po skupině.';
const LOGIN_EXPIRED = 'Přihlášení trvalo příliš dlouho, začněte znovu';
const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchstart'];

export interface Keys {
	vaultKey: CryptoKey;
	identity: Identity & { username: string };
}

/** Heslo bylo správné, ale účet chrání ještě druhý krok. */
export interface PendingLogin {
	username: string;
	ticket: string;
	wrapKey: CryptoKey;
	/** Místo kódu z telefonu jde použít i přístupový klíč. */
	hasPasskey: boolean;
}

/** Nový záchranný kód. Začne platit až uložením, do té doby platí ten starý. */
export interface RecoveryDraft {
	code: string;
	save: () => Promise<void>;
}

/** Přístupový klíč vytvořený v zařízení, který ještě není uložený. */
export interface PasskeyDraft {
	/** Skutečně klíč použije a řekne, jestli umí otevřít trezor. */
	test: () => Promise<boolean>;
	save: (name: string) => Promise<Passkey>;
}

/** Trezor otevřený záchranným kódem, který čeká na nové hlavní heslo. */
export interface OpenedRecovery {
	username: string;
	ticket: string;
	rawVaultKey: Bytes;
}

/** Potvrzení, že toto zařízení už druhým krokem prošlo. Samo bez hesla nic neotevře. */
const deviceToken = {
	load: (username: string) =>
		localStorage.getItem(DEVICE_KEY + username) ??
		sessionStorage.getItem(DEVICE_KEY + username) ??
		undefined,
	save(username: string, token: string, remember: boolean) {
		this.clear(username);
		(remember ? localStorage : sessionStorage).setItem(DEVICE_KEY + username, token);
	},
	clear(username: string) {
		localStorage.removeItem(DEVICE_KEY + username);
		sessionStorage.removeItem(DEVICE_KEY + username);
	}
};

/**
 * Jediné místo, které drží přihlášení a klíče. Vše je jen v paměti: obnovení stránky, nová karta
 * i zamčení klíče zahodí a je potřeba znovu zadat hlavní heslo.
 */
class Session {
	status = $state<'anonymous' | 'locked' | 'unlocked'>('anonymous');
	username = $state('');
	user = $state.raw<Account | null>(null);
	/** Profilový obrázek jako adresa data:. Vidí ho jen jeho majitel. */
	avatar = $state.raw('');
	/** Záchranný kód připravený hned po registraci, aby se heslo nemuselo zadávat znovu. */
	recoveryDraft = $state.raw<RecoveryDraft | null>(null);
	/** Sekundy do zamčení kvůli nečinnosti, 0 mimo poslední minutu. */
	secondsToLock = $state(0);

	#keys: Keys | null = null;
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

	/**
	 * Přihlášení i odemčení, obojí ověřuje hlavní heslo na serveru. Když účet chrání druhý krok,
	 * vrátí rozpracované přihlášení a pokračuje se kódem.
	 */
	async login(username: string, password: string): Promise<PendingLogin | null> {
		username = username.trim().toLowerCase();
		const { authKey, wrapKey } = await this.#passwordKeys(username, password);
		const { data } = await explain(
			api.auth.login({
				username,
				auth_key: authKey,
				device_token: deviceToken.load(username)
			}),
			{ 401: WRONG_LOGIN }
		);
		if ('ticket' in data) {
			deviceToken.clear(username);
			return { username, ticket: data.ticket, wrapKey, hasPasskey: data.has_passkey };
		}
		await this.#openWithPassword(username, data, wrapKey);
		return null;
	}

	async loginWithCode(
		{ username, ticket, wrapKey }: PendingLogin,
		code: string,
		remember: boolean
	) {
		const { data } = await explain(
			api.auth.loginWithCode({
				ticket,
				code: code.replace(/\s/g, ''),
				remember,
				device_name: deviceName(navigator.userAgent)
			}),
			{
				401: LOGIN_EXPIRED,
				403: 'Kód nesouhlasí. Každý platí jen jednou, zkuste ten další.',
				422: 'Kód má 6 číslic'
			}
		);
		if (data.device_token) deviceToken.save(username, data.device_token, remember);
		await this.#openWithPassword(username, data, wrapKey);
	}

	/** Ztracený telefon: druhý krok se vypne a záchranný kód přestane platit. */
	async loginWithRecoveryCode({ username, ticket, wrapKey }: PendingLogin, code: string) {
		const keys = await deriveRecoveryKeys(code);
		if (!keys) throw new AppError(WRONG_RECOVERY_CODE);
		const { data } = await explain(
			api.auth.loginWithRecoveryCode({ ticket, recovery_key: keys.authKey }),
			{ 401: LOGIN_EXPIRED, 403: 'Záchranný kód nesouhlasí' }
		);
		await this.#openWithPassword(username, data, wrapKey);
	}

	/** Zapomenuté heslo, první krok: kód otevře klíč trezoru. Na serveru se nic nezmění. */
	async startRecovery(username: string, code: string): Promise<OpenedRecovery> {
		username = username.trim().toLowerCase();
		const keys = await deriveRecoveryKeys(code);
		if (!keys) throw new AppError(WRONG_RECOVERY_CODE);
		const { data } = await explain(
			api.auth.startRecovery({ username, recovery_key: keys.authKey }),
			{ 401: 'Uživatelské jméno nebo záchranný kód nesouhlasí' }
		);
		const rawVaultKey = await open(
			keys.wrapKey,
			data.recovery_wrapped_vault_key,
			recoveryContext(username)
		);
		return { username, ticket: data.ticket, rawVaultKey };
	}

	/** Druhý krok nastaví nové heslo a nový kód najednou a rovnou přihlásí. */
	async finishRecovery(
		{ username, ticket, rawVaultKey }: OpenedRecovery,
		password: string,
		code: string
	) {
		const wrapped = await wrapWithPassword(username, password, rawVaultKey);
		const { data } = await explain(
			api.auth.finishRecovery({
				ticket,
				...wrapped.request,
				...(await wrapWithCode(username, code, rawVaultKey))
			}),
			{ 401: 'Obnova trvala příliš dlouho, začněte znovu' }
		);
		deviceToken.clear(username);
		await this.#open(username, data, rawVaultKey);
	}

	get prefersPasskey(): boolean {
		return localStorage.getItem(PASSKEY_KEY) !== null;
	}

	/** Celé přihlášení jedním dotykem. Uživatele určí klíč, který si člověk vybere. */
	async loginWithPasskey() {
		const { ticket, options } = (await api.auth.startPasskeyLogin({})).data;
		const { id, credential, wrapKey } = await usePasskey(options as never);
		if (!wrapKey) {
			throw new AppError('Tento klíč nebo prohlížeč trezor otevřít neumí. Zadejte hlavní heslo.');
		}
		const { data } = await explain(
			api.auth.loginWithPasskey({
				ticket,
				credential,
				device_name: deviceName(navigator.userAgent)
			}),
			{
				401: 'Tento klíč k žádnému účtu nepatří. Možná byl odebrán v nastavení.',
				409: 'Tento klíč slouží jen jako druhý krok. Zadejte hlavní heslo.'
			}
		);
		const { username } = data.user;
		const rawVaultKey = await open(
			wrapKey,
			data.passkey_vault_key!,
			passkeyContext(username, id)
		).catch(() => {
			throw new AppError(
				'Klíč trezor neotevřel. Zadejte hlavní heslo, klíč v nastavení odeberte a přidejte znovu.'
			);
		});
		await this.#open(username, data, rawVaultKey);
		localStorage.setItem(PASSKEY_KEY, '1');
	}

	/** Heslo už je ověřené a klíč nahradí kód z telefonu. */
	async confirmWithPasskey({ username, ticket, wrapKey }: PendingLogin, remember: boolean) {
		const started = await explain(api.auth.startPasskeyLogin({ login_ticket: ticket }), {
			401: LOGIN_EXPIRED
		});
		const { credential } = await usePasskey(started.data.options as never);
		const { data } = await explain(
			api.auth.loginWithPasskey({
				ticket: started.data.ticket,
				login_ticket: ticket,
				credential,
				remember,
				device_name: deviceName(navigator.userAgent)
			}),
			{ 401: 'Přístupový klíč nesouhlasí' }
		);
		if (data.device_token) deviceToken.save(username, data.device_token, remember);
		await this.#openWithPassword(username, data, wrapKey);
	}

	async createPasskey(password: string): Promise<PasskeyDraft> {
		const { username, authKey, rawVaultKey } = await this.#confirm(password);
		const { ticket, options } = (await api.users.startAddingPasskey({ auth_key: authKey })).data;
		const { id, credential } = await createPasskey(options as never);
		let wrapped_vault_key: string | null = null;
		return {
			test: async () => {
				const { wrapKey } = await usePasskey({
					// Tady nejde o přihlášení, odpověď se nikam neposílá
					challenge: toBase64Url(randomBytes(32)),
					rpId: (options.rp as { id: string }).id,
					allowCredentials: [{ id, type: 'public-key' }]
				});
				wrapped_vault_key =
					wrapKey && (await seal(wrapKey, rawVaultKey, passkeyContext(username, id)));
				return wrapped_vault_key !== null;
			},
			save: async (name) => {
				const { data } = await explain(
					api.users.addPasskey({ ticket, credential, name, wrapped_vault_key }),
					{ 401: 'Přidání trvalo příliš dlouho, začněte znovu' }
				);
				this.countPasskeys((this.user?.passkey_count ?? 0) + 1);
				return data;
			}
		};
	}

	countPasskeys(passkey_count: number) {
		if (this.user) this.user = { ...this.user, passkey_count };
	}

	async #openWithPassword(username: string, response: ApiSession, wrapKey: CryptoKey) {
		const wrapped = response.keys.wrapped_vault_key;
		await this.#open(username, response, await open(wrapKey, wrapped, ['vault-key', username]));
	}

	/** Společný konec každého přihlášení. */
	async #open(username: string, response: ApiSession, rawVaultKey: Bytes) {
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
		void this.#loadAvatar(this.#keys);
	}

	async #passwordKeys(username: string, password: string) {
		const params = (await api.auth.getKdfParams({ username })).data as KdfParams;
		return derivePasswordKeys(password, params);
	}

	/** Před citlivou změnou: ověří heslo znovu a vrátí klíč trezoru, aby šel přebalit. */
	async #confirm(password: string) {
		const { username } = this;
		const { authKey, wrapKey } = await this.#passwordKeys(username, password);
		const { data } = await explain(api.users.confirm({ auth_key: authKey }), {
			403: WRONG_PASSWORD
		});
		const rawVaultKey = await open(wrapKey, data.wrapped_vault_key, ['vault-key', username]);
		return { username, authKey, rawVaultKey };
	}

	async prepareRecovery(password: string): Promise<RecoveryDraft> {
		const { username, authKey, rawVaultKey } = await this.#confirm(password);
		const code = await newRecoveryCode();
		return {
			code,
			save: async () => {
				const { data } = await api.users.setRecoveryCode({
					auth_key: authKey,
					...(await wrapWithCode(username, code, rawVaultKey))
				});
				if (this.status === 'unlocked') this.user = data;
				this.recoveryDraft = null;
			}
		};
	}

	async enableTwoFactor(password: string, secret: string, code: string) {
		const { authKey } = await this.#confirm(password);
		const { data } = await explain(
			api.users.enableTwoFactor({ auth_key: authKey, secret, code: code.replace(/\s/g, '') }),
			{
				400: 'Kód nesouhlasí. Zkuste další a zkontrolujte, že má telefon správný čas.',
				422: 'Kód má 6 číslic'
			}
		);
		if (this.status === 'unlocked') this.user = data;
	}

	async disableTwoFactor(password: string) {
		const { username, authKey } = await this.#confirm(password);
		const { data } = await api.users.disableTwoFactor({ auth_key: authKey });
		deviceToken.clear(username);
		if (this.status === 'unlocked') this.user = data;
	}

	/** Přebalí klíč trezoru novým heslem. Data se nemění a ostatní přihlášení skončí. */
	async changePassword(current: string, next: string) {
		const keys = this.keys;
		const { username, authKey, rawVaultKey } = await this.#confirm(current);
		const { request } = await wrapWithPassword(username, next, rawVaultKey);
		const { data } = await api.users.changePassword({ current_auth_key: authKey, ...request });
		if (this.isCurrent(keys)) this.#setToken(data);
	}

	async deleteAccount(password: string) {
		// Heslo se ověří dřív, než se cokoli smaže
		const { username, authKey } = await this.#confirm(password);
		await api.users.deleteAccount({ auth_key: authKey });
		deviceToken.clear(username);
		this.logout();
	}

	/** Zneplatní přihlášení na všech zařízeních včetně tohoto. */
	async logoutEverywhere() {
		await api.auth.logoutEverywhere();
		this.logout();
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

	/** Bez obrázku se obejít dá, proto na něj odemčení nečeká a chyba se nehlásí. */
	async #loadAvatar(keys: Keys) {
		try {
			const { avatar } = (await api.users.getAvatar()).data;
			if (!avatar) return;
			const url = await openJson<string>(keys.vaultKey, avatar, ['avatar', keys.identity.username]);
			if (this.isCurrent(keys)) this.avatar = url;
		} catch {
			// Zůstane iniciála
		}
	}

	async setAvatar(url: string) {
		const keys = this.keys;
		if (url) {
			const context = ['avatar', keys.identity.username] as const;
			await api.users.updateAvatar({ avatar: await sealJson(keys.vaultKey, url, context) });
		} else {
			await api.users.deleteAvatar();
		}
		if (this.isCurrent(keys)) this.avatar = url;
	}

	#setToken(token: Token) {
		this.#tokenExpires = Date.now() + token.expires_in * 1000;
		api.setSecurityData(token.access_token);
	}

	#clear() {
		clearInterval(this.#timer);
		for (const name of ACTIVITY_EVENTS) window.removeEventListener(name, this.#onActivity, true);
		document.removeEventListener('visibilitychange', this.#tick);
		window.removeEventListener('pageshow', this.#tick);
		this.#keys = null;
		api.setSecurityData(null);
		this.user = null;
		this.avatar = '';
		this.recoveryDraft = null;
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
		const remaining = this.#lastActivity + preferences.lockMinutes * 60_000 - now;
		if (remaining <= 0 || now >= this.#tokenExpires) {
			this.lock();
			return;
		}
		this.secondsToLock = remaining <= WARNING_MS ? Math.ceil(remaining / 1000) : 0;

		// Token platí 15 minut, i když si uživatel zvolil delší čas do zamčení
		if (this.#tokenExpires - now < RENEW_BEFORE_MS) this.#renew();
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

/** Doplní chybě serveru srozumitelný text podle toho, co uživatel právě dělal. */
async function explain<T>(request: Promise<T>, messages: Record<number, string>): Promise<T> {
	try {
		return await request;
	} catch (error) {
		for (const [status, message] of Object.entries(messages)) {
			if (hasStatus(error, Number(status))) throw new AppError(message);
		}
		throw error;
	}
}

const passkeyContext = (username: string, id: string) =>
	['vault-key', 'passkey', username, id] as const;

const recoveryContext = (username: string) => ['vault-key', 'recovery', username] as const;

async function wrapWithPassword(username: string, password: string, rawVaultKey: Bytes) {
	const params = newKdfParams();
	const { authKey, wrapKey } = await derivePasswordKeys(password, params);
	const wrapped_vault_key = await seal(wrapKey, rawVaultKey, ['vault-key', username]);
	return { wrapKey, request: { auth_key: authKey, ...params, wrapped_vault_key } };
}

async function wrapWithCode(username: string, code: string, rawVaultKey: Bytes) {
	const keys = (await deriveRecoveryKeys(code))!;
	return {
		recovery_key: keys.authKey,
		recovery_wrapped_vault_key: await seal(keys.wrapKey, rawVaultKey, recoveryContext(username))
	};
}

export const session = new Session();
