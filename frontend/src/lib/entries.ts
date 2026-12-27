import type { Category, Credential, ReceivedShare } from '#lib/vault.svelte.ts';

interface Base {
	/** Odlišuje vlastní a sdílené záznamy v jednom seznamu. */
	key: string;
	title: string;
	username: string;
	urls: string[];
	hasTotp: boolean;
	favorite: boolean;
	createdAt: string;
	updatedAt: string;
}

export type OwnEntry = Base & { kind: 'own'; item: Credential; category?: Category };
export type SharedEntry = Base & { kind: 'shared'; item: ReceivedShare };
export type Entry = OwnEntry | SharedEntry;

export type Filter = 'all' | 'favorite' | 'shared' | `category:${string}`;
export type Sort = 'title' | 'updated' | 'created';

export const entryKey = (kind: Entry['kind'], id: string | number) => `${kind}:${id}`;

export function toEntries(
	credentials: Credential[],
	received: ReceivedShare[],
	categories: Category[],
	isFavorite: (credentialId: string) => boolean
): Entry[] {
	const byId = new Map(categories.map((category) => [category.id, category]));
	return [
		...credentials.map((item): OwnEntry => {
			const { title, username, urls, hasTotp, createdAt, updatedAt } = item;
			const favorite = isFavorite(item.id);
			const base = { title, username, urls, hasTotp, favorite, createdAt, updatedAt };
			const category = byId.get(item.categoryIds[0]);
			return { ...base, key: entryKey('own', item.id), kind: 'own', item, category };
		}),
		...received.map((item): SharedEntry => {
			const { title, username, urls, hasTotp, updatedAt, raw } = item;
			const favorite = isFavorite(raw.credential_id);
			const createdAt = raw.created_at;
			const base = { title, username, urls, hasTotp, favorite, createdAt, updatedAt };
			return { ...base, key: entryKey('shared', item.id), kind: 'shared', item };
		})
	];
}

/** Sdílená kopie má stejné ID hesla jako originál, takže přežije i nové nasdílení. */
export const credentialId = (entry: Entry): string =>
	entry.kind === 'own' ? entry.item.id : entry.item.raw.credential_id;

const collator = new Intl.Collator('cs', { numeric: true, sensitivity: 'base' });

/** Hledání nerozlišuje velikost písmen ani háčky a čárky. */
export const normalize = (text: string) =>
	text
		.normalize('NFD')
		.replace(/\p{Diacritic}/gu, '')
		.toLowerCase();

function matches(entry: Entry, filter: Filter): boolean {
	if (filter === 'all') return true;
	if (filter === 'favorite') return entry.favorite;
	if (filter === 'shared') return entry.kind === 'shared';
	return entry.kind === 'own' && entry.item.categoryIds.includes(filter.slice('category:'.length));
}

export function selectEntries(
	entries: Entry[],
	{ search, filter, sort }: { search: string; filter: Filter; sort: Sort }
): Entry[] {
	const words = normalize(search).split(/\s+/).filter(Boolean);
	const byTitle = (a: Entry, b: Entry) => collator.compare(a.title, b.title);
	const newest = (field: 'createdAt' | 'updatedAt') => (a: Entry, b: Entry) =>
		b[field].localeCompare(a[field]) || byTitle(a, b);
	const compare = {
		title: byTitle,
		updated: newest('updatedAt'),
		created: newest('createdAt')
	}[sort];

	return entries
		.filter((entry) => {
			if (!matches(entry, filter)) return false;
			const sender = entry.kind === 'shared' ? entry.item.sender : '';
			const text = normalize(`${entry.title} ${entry.username} ${entry.urls.join(' ')} ${sender}`);
			return words.every((word) => text.includes(word));
		})
		.sort(compare);
}
