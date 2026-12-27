/**
 * Záchranný kód: 200 náhodných bitů, které uživatel uloží mimo počítač. Stejně jako z hlavního
 * hesla z něj vznikají dva nezávislé klíče, server tedy kód nikdy nevidí.
 */
import { type Bytes, randomBytes } from './encoding.ts';
import { type PasswordKeys, splitKey } from './kdf.ts';
import { fromBase32, toBase32 } from './totp.ts';

const DATA_BYTES = 25;
const DATA_CHARS = 40;
const CHECK_CHARS = 4;
export const RECOVERY_GROUPS = (DATA_CHARS + CHECK_CHARS) / 4;

/** Čtyři znaky navíc odhalí překlep dřív, než se kód pošle na server. */
async function checksum(data: Bytes): Promise<string> {
	const hash = await crypto.subtle.digest('SHA-256', data);
	return toBase32(new Uint8Array(hash)).slice(0, CHECK_CHARS);
}

export async function newRecoveryCode(): Promise<string> {
	const data = randomBytes(DATA_BYTES);
	const text = toBase32(data) + (await checksum(data));
	return text.match(/.{4}/g)!.join('-');
}

/** Odstraní mezery a pomlčky a opraví znaky, které se při opisování pletou. */
const clean = (text: string): string =>
	text
		.toUpperCase()
		.replace(/[^A-Z0-9]/g, '')
		.replaceAll('0', 'O')
		.replaceAll('1', 'I')
		.replaceAll('8', 'B');

export const sameGroup = (a: string, b: string): boolean => clean(a) === clean(b);

/** Vrátí null, když kód není úplný nebo je v něm překlep. */
export async function parseRecoveryCode(text: string): Promise<Bytes | null> {
	const code = clean(text);
	if (code.length !== DATA_CHARS + CHECK_CHARS) return null;
	const data = fromBase32(code.slice(0, DATA_CHARS));
	return data && (await checksum(data)) === code.slice(DATA_CHARS) ? data : null;
}

export async function deriveRecoveryKeys(code: string): Promise<PasswordKeys | null> {
	const data = await parseRecoveryCode(code);
	return data && splitKey(data, 'recovery-');
}
