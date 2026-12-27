/**
 * Jediný formát pro všechna šifrovaná data: v2.<iv>.<šifrovaný text>, AES-256-GCM.
 *
 * Kontext (druh, ID položky, pole) není tajný, ale je součástí ověření. Server tak nemůže
 * prohodit data mezi položkami. IV vzniká vždy znovu a nejde ho zvenku zadat.
 */
import { type Bytes, fromBase64, randomBytes, toBase64, utf8 } from './encoding.ts';

const VERSION = 'v2';
const IV_BYTES = 12;
const PADDING = 64;

export type Context = readonly [kind: string, ...parts: string[]];

const associatedData = (context: Context) => utf8(JSON.stringify(['passowl', VERSION, ...context]));

export const importKey = (raw: Bytes): Promise<CryptoKey> =>
	crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);

export async function seal(key: CryptoKey, data: Bytes, context: Context): Promise<string> {
	const iv = randomBytes(IV_BYTES);
	const encrypted = await crypto.subtle.encrypt(
		{ name: 'AES-GCM', iv, additionalData: associatedData(context) },
		key,
		data
	);
	return `${VERSION}.${toBase64(iv)}.${toBase64(encrypted)}`;
}

export async function open(key: CryptoKey, envelope: string, context: Context): Promise<Bytes> {
	const [version, iv, data, ...rest] = envelope.split('.');
	if (version !== VERSION || !iv || !data || rest.length) throw new Error('Neznámý formát dat');
	const decrypted = await crypto.subtle.decrypt(
		{ name: 'AES-GCM', iv: fromBase64(iv), additionalData: associatedData(context) },
		key,
		fromBase64(data)
	);
	return new Uint8Array(decrypted);
}

export function sealJson(key: CryptoKey, value: unknown, context: Context): Promise<string> {
	const json = utf8(JSON.stringify(value));
	// Mezery na konci JSON nevadí a skryjí přesnou délku, například délku hesla
	const padded = new Uint8Array(Math.ceil(json.length / PADDING) * PADDING).fill(0x20);
	padded.set(json);
	return seal(key, padded, context);
}

export async function openJson<T>(key: CryptoKey, envelope: string, context: Context): Promise<T> {
	return JSON.parse(new TextDecoder().decode(await open(key, envelope, context)));
}
