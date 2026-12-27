/** Chyba, jejíž text je určený uživateli. */
export class AppError extends Error {}

interface ApiFailure {
	status: number;
	error?: { detail?: string | { loc?: (string | number)[] }[] } | null;
}

export const STALE_MESSAGE =
	'Záznam se mezitím změnil jinde. Novou verzi uvidíte po zavření okna, dalším uložením ji přepíšete.';

const CONFLICTS: [string, string][] = [
	['Changed elsewhere', STALE_MESSAGE],
	['Username already', 'Uživatelské jméno již existuje'],
	['Already shared', 'S tímto uživatelem už heslo sdílíte'],
	['Limit reached', 'Dosáhli jste limitu úložiště svého účtu']
];

export const hasStatus = (error: unknown, status: number): boolean =>
	(error as ApiFailure | undefined)?.status === status;

export function errorMessage(error: unknown, fallback: string): string {
	if (error instanceof AppError) return error.message;
	// fetch hlásí nedostupný server jako TypeError
	if (error instanceof TypeError) {
		return 'Nepodařilo se připojit k serveru. Zkontrolujte připojení k internetu.';
	}

	const { status, error: body } = (error ?? {}) as ApiFailure;
	const detail = body?.detail;
	switch (status) {
		case 401:
			return 'Přihlášení vypršelo';
		case 403:
			return 'K této akci nemáte oprávnění';
		case 409:
			return CONFLICTS.find(([start]) => String(detail).startsWith(start))?.[1] ?? fallback;
		case 413:
			return 'Obsah je příliš velký';
		case 422: {
			const fields = Array.isArray(detail) ? detail.map((item) => item.loc?.at(-1)) : [];
			const names = [...new Set(fields.filter(Boolean))];
			return names.length ? `Neplatná hodnota: ${names.join(', ')}` : fallback;
		}
		case 429:
			return 'Příliš mnoho pokusů. Počkejte několik minut a zkuste to znovu.';
		default:
			return fallback;
	}
}
