export const formatDate = (date: string): string => new Date(date).toLocaleDateString('cs-CZ');

export const formatDateTime = (date: string): string =>
	new Date(date).toLocaleString('cs-CZ', { dateStyle: 'medium', timeStyle: 'short' });

/** Český tvar po číslovce: 1 heslo, 2 hesla, 5 hesel. */
export function plural(count: number, one: string, few: string, many: string): string {
	if (count === 1) return one;
	return count >= 2 && count <= 4 ? few : many;
}
