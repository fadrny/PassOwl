const LETTERS = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';
const DIGITS = '23456789';
const SYMBOLS = '!@#$%^&*()_+-=';

/** Rovnoměrně náhodné číslo menší než max, bez zkreslení operací modulo. */
function randomIndex(max: number): number {
	const limit = Math.floor(0x1_0000_0000 / max) * max;
	const buffer = new Uint32Array(1);
	do crypto.getRandomValues(buffer);
	while (buffer[0] >= limit);
	return buffer[0] % max;
}

export interface PasswordOptions {
	length: number;
	digits: boolean;
	symbols: boolean;
}

export function generatePassword({ length, digits, symbols }: PasswordOptions): string {
	const groups = [LETTERS, ...(digits ? [DIGITS] : []), ...(symbols ? [SYMBOLS] : [])];
	const charset = groups.join('');
	for (;;) {
		const password = Array.from({ length }, () => charset[randomIndex(charset.length)]).join('');
		// Weby často vyžadují znak z každé skupiny
		if (groups.every((group) => [...password].some((char) => group.includes(char)))) {
			return password;
		}
	}
}

/** Náhodná česká slova ze seznamu 2048 slov BIP-39. Každé přidá 11 bitů, šest jich dá 66. */
export async function generatePassphrase(words: number): Promise<string> {
	const { wordlist } = await import('@scure/bip39/wordlists/czech.js');
	return Array.from({ length: words }, () => wordlist[randomIndex(wordlist.length)]).join('-');
}
