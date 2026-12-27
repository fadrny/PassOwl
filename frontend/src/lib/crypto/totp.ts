/** Jednorázové ověřovací kódy podle RFC 6238. Počítají se jen v prohlížeči. */
import { type Bytes } from './encoding.ts';

export interface TotpKey {
	secret: Bytes;
	hash: 'SHA-1' | 'SHA-256' | 'SHA-512';
	digits: number;
	/** Platnost kódu v sekundách. */
	period: number;
}

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const MIN_SECRET_CHARS = 8;

export function toBase32(data: Bytes): string {
	let bits = '';
	for (const byte of data) bits += byte.toString(2).padStart(8, '0');
	return (bits.match(/.{1,5}/g) ?? [])
		.map((group) => BASE32[parseInt(group.padEnd(5, '0'), 2)])
		.join('');
}

/** Vrátí null, když text není platný Base32. Zbylé bity na konci zahodí. */
export function fromBase32(text: string): Bytes | null {
	const clean = text.toUpperCase().replace(/[\s-]/g, '').replace(/=+$/, '');
	if (!/^[A-Z2-7]*$/.test(clean)) return null;
	let bits = '';
	for (const char of clean) bits += BASE32.indexOf(char).toString(2).padStart(5, '0');
	return Uint8Array.from(bits.match(/.{8}/g) ?? [], (byte) => parseInt(byte, 2));
}

/** Přečte klíč, jak ho weby ukazují: samotný text, nebo odkaz otpauth:// z QR kódu. */
export function parseTotp(text: string): TotpKey | null {
	text = text.trim();
	const uri = /^otpauth:\/\/totp\/[^?]*\?(.+)$/i.exec(text);
	const params = new URLSearchParams(uri?.[1] ?? { secret: text });

	const encoded = params.get('secret') ?? '';
	const secret = encoded.length >= MIN_SECRET_CHARS ? fromBase32(encoded) : null;
	const hash = {
		SHA1: 'SHA-1' as const,
		SHA256: 'SHA-256' as const,
		SHA512: 'SHA-512' as const
	}[(params.get('algorithm') ?? 'SHA1').toUpperCase().replace('-', '')];
	const digits = Number(params.get('digits') ?? 6);
	const period = Number(params.get('period') ?? 30);

	const valid =
		Number.isInteger(digits) &&
		digits >= 6 &&
		digits <= 8 &&
		Number.isInteger(period) &&
		period >= 10 &&
		period <= 300;
	return secret?.length && hash && valid ? { secret, hash, digits, period } : null;
}

export async function totpCode(key: TotpKey, now: number): Promise<string> {
	const counter = new DataView(new ArrayBuffer(8));
	counter.setBigUint64(0, BigInt(Math.floor(now / 1000 / key.period)));
	const hmacKey = await crypto.subtle.importKey(
		'raw',
		key.secret,
		{ name: 'HMAC', hash: key.hash },
		false,
		['sign']
	);
	const mac = new DataView(await crypto.subtle.sign('HMAC', hmacKey, counter));
	const offset = mac.getUint8(mac.byteLength - 1) & 0xf;
	const number = mac.getUint32(offset) & 0x7fffffff;
	return String(number % 10 ** key.digits).padStart(key.digits, '0');
}

/** Kolik sekund ještě platí současný kód. */
export const secondsLeft = ({ period }: TotpKey, now: number): number =>
	period - (Math.floor(now / 1000) % period);
