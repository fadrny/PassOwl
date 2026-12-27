import { AppError } from './errors.ts';

/**
 * Vrátí adresu, kterou je bezpečné otevřít, nebo null.
 * Adresy pocházejí i od jiných uživatelů (sdílení), proto jsou povoleny jen http a https.
 */
export function toSafeUrl(input: string | null | undefined): string | null {
	const value = input?.trim();
	if (!value) return null;

	// "example.com" a "localhost:3000" jsou adresy bez schématu, "javascript:x" nikoli
	const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(value);
	const hostWithPort = /^[a-z0-9.-]+:\d{1,5}(?:[/?#]|$)/i.test(value);
	const candidate = hasScheme && !hostWithPort ? value : `https://${value}`;

	try {
		const url = new URL(candidate);
		const web = url.protocol === 'https:' || url.protocol === 'http:';
		return web && url.hostname ? url.href : null;
	} catch {
		return null;
	}
}

/** Připraví adresu k uložení. Prázdná hodnota je v pořádku, neplatná vyhodí chybu. */
export function normalizeUrl(input: string | null | undefined): string | null {
	if (!input?.trim()) return null;
	const url = toSafeUrl(input);
	if (!url) throw new AppError('Neplatná adresa URL. Povoleny jsou jen adresy http a https.');
	return url;
}

/** Kratší podoba k zobrazení, bez schématu a lomítka na konci. */
export function displayUrl(url: string): string {
	return url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
}
