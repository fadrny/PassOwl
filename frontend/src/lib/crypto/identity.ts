/** Klíče pro sdílení: RSA-OAEP pro šifrování příjemci, ECDSA pro podpis odesílatele. */
import { fromBase64, toBase64, utf8 } from './encoding.ts';

const RSA = { name: 'RSA-OAEP', hash: 'SHA-256' };
const ECDSA = { name: 'ECDSA', namedCurve: 'P-256' };

export interface PublicKeys {
	encryption_public_key: string;
	signing_public_key: string;
}

/** Podoba uložená v trezoru. Obsahuje i veřejné klíče, aby je server nemohl zaměnit. */
export interface StoredIdentity extends PublicKeys {
	encryption_private_key: string;
	signing_private_key: string;
}

export interface Identity extends PublicKeys {
	decryptionKey: CryptoKey;
	signingKey: CryptoKey;
}

export async function generateIdentity(): Promise<StoredIdentity> {
	const [encryption, signing] = await Promise.all([
		crypto.subtle.generateKey(
			{ ...RSA, modulusLength: 3072, publicExponent: new Uint8Array([1, 0, 1]) },
			true,
			['encrypt', 'decrypt']
		),
		crypto.subtle.generateKey(ECDSA, true, ['sign', 'verify'])
	]);
	const exportKey = async (format: 'spki' | 'pkcs8', key: CryptoKey) =>
		toBase64(await crypto.subtle.exportKey(format, key));
	return {
		encryption_public_key: await exportKey('spki', encryption.publicKey),
		encryption_private_key: await exportKey('pkcs8', encryption.privateKey),
		signing_public_key: await exportKey('spki', signing.publicKey),
		signing_private_key: await exportKey('pkcs8', signing.privateKey)
	};
}

export async function importIdentity(stored: StoredIdentity): Promise<Identity> {
	const [decryptionKey, signingKey] = await Promise.all([
		crypto.subtle.importKey('pkcs8', fromBase64(stored.encryption_private_key), RSA, false, [
			'decrypt'
		]),
		crypto.subtle.importKey('pkcs8', fromBase64(stored.signing_private_key), ECDSA, false, ['sign'])
	]);
	return {
		encryption_public_key: stored.encryption_public_key,
		signing_public_key: stored.signing_public_key,
		decryptionKey,
		signingKey
	};
}

export const importEncryptionKey = (publicKey: string): Promise<CryptoKey> =>
	crypto.subtle.importKey('spki', fromBase64(publicKey), RSA, false, ['encrypt']);

export const importVerifyKey = (publicKey: string): Promise<CryptoKey> =>
	crypto.subtle.importKey('spki', fromBase64(publicKey), ECDSA, false, ['verify']);

/** Kód pro porovnání po telefonu: 12 skupin po 5 číslicích, asi 199 bitů. */
export async function fingerprint(username: string, keys: PublicKeys): Promise<string> {
	const message = JSON.stringify([
		'passowl/v2/fingerprint',
		username,
		keys.encryption_public_key,
		keys.signing_public_key
	]);
	const hash = new Uint8Array(await crypto.subtle.digest('SHA-512', utf8(message)));
	const groups = Array.from({ length: 12 }, (_, group) => {
		const value = hash
			.subarray(group * 5, group * 5 + 5)
			.reduce((sum, byte) => sum * 256 + byte, 0);
		return String(value % 100_000).padStart(5, '0');
	});
	return groups.join(' ');
}
