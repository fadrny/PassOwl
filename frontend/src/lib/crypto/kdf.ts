/**
 * Klíče odvozené z hlavního hesla.
 *
 * Heslo -> PBKDF2 -> hlavní klíč -> HKDF -> dva nezávislé klíče:
 *   auth  se posílá serveru jako důkaz znalosti hesla
 *   wrap  nikdy neopustí prohlížeč a odemyká klíč trezoru
 * Díky různým štítkům nelze z auth klíče spočítat wrap klíč, ať server pošle jakoukoli sůl.
 */
import { type Bytes, fromBase64, randomBytes, toBase64, utf8 } from './encoding.ts';

export const KDF_ITERATIONS = 600_000;
const MAX_KDF_ITERATIONS = 10_000_000;
const SALT_BYTES = 16;

export interface KdfParams {
	kdf_salt: string;
	kdf_iterations: number;
}

export interface PasswordKeys {
	authKey: string;
	wrapKey: CryptoKey;
}

export const newKdfParams = (): KdfParams => ({
	kdf_salt: toBase64(randomBytes(SALT_BYTES)),
	kdf_iterations: KDF_ITERATIONS
});

export async function derivePasswordKeys(
	password: string,
	params: KdfParams
): Promise<PasswordKeys> {
	const salt = fromBase64(params.kdf_salt);
	const iterations = params.kdf_iterations;
	// Parametry posílá server, nesmí odvození oslabit
	if (
		salt.length !== SALT_BYTES ||
		!Number.isInteger(iterations) ||
		iterations < KDF_ITERATIONS ||
		iterations > MAX_KDF_ITERATIONS
	) {
		throw new Error('Server poslal nebezpečné parametry pro odvození klíče');
	}

	// Stejné heslo může různá klávesnice zapsat jinými znaky Unicode
	const secret = utf8(password.normalize('NFKC'));
	const passwordKey = await crypto.subtle.importKey('raw', secret, 'PBKDF2', false, ['deriveBits']);
	const masterKey = await crypto.subtle.deriveBits(
		{ name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
		passwordKey,
		256
	);
	return splitKey(masterKey);
}

/** Z jednoho tajemství dva nezávislé klíče: důkaz pro server a klíč, který zůstane v prohlížeči. */
export async function splitKey(
	secret: ArrayBuffer | Bytes,
	label: '' | 'recovery-' | 'passkey-' = ''
): Promise<PasswordKeys> {
	const base = await crypto.subtle.importKey('raw', secret, 'HKDF', false, [
		'deriveBits',
		'deriveKey'
	]);
	const hkdf = (purpose: string) => ({
		name: 'HKDF',
		hash: 'SHA-256',
		salt: new Uint8Array(),
		info: utf8(`passowl/v2/${label}${purpose}`)
	});

	const [authKey, wrapKey] = await Promise.all([
		crypto.subtle.deriveBits(hkdf('auth'), base, 256),
		crypto.subtle.deriveKey(hkdf('wrap'), base, { name: 'AES-GCM', length: 256 }, false, [
			'encrypt',
			'decrypt'
		])
	]);
	return { authKey: toBase64(authKey), wrapKey };
}
