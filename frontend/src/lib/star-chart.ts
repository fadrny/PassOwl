import type { Entry } from './entries.ts';

export interface Star {
	key: string;
	x: number;
	y: number;
	favorite: boolean;
}

export interface Constellation {
	name: string;
	/** Hvězdy v pořadí, ve kterém je spojuje čára. */
	stars: Star[];
}

/** Mapa má poloměr 100 a střed v nule. */
const INNER = 14;
const OUTER = 76;
const MAX_STARS = 300;
const MAX_CONSTELLATIONS = 5;
const MAX_LINES = 12;

/** FNV-1a: z klíče záznamu udělá pokaždé stejné číslo od 0 do 1. */
function fraction(text: string): number {
	let hash = 0x811c9dc5;
	for (const char of text) hash = Math.imul(hash ^ char.codePointAt(0)!, 0x01000193);
	hash = Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d);
	return ((hash ^ (hash >>> 13)) >>> 0) / 2 ** 32;
}

/** Výseč oblohy v radiánech. Bez kategorie má hvězda k dispozici celou. */
interface Sector {
	from: number;
	width: number;
}

const WHOLE: Sector = { from: 0, width: 2 * Math.PI };

function toStar({ key, favorite }: Entry, { from, width }: Sector): Star {
	const angle = from + fraction(`${key}:angle`) * width;
	// Odmocnina rozloží hvězdy po ploše rovnoměrně, jinak by se tlačily u středu
	const radius = Math.sqrt(INNER ** 2 + fraction(`${key}:radius`) * (OUTER ** 2 - INNER ** 2));
	return { key, favorite, x: radius * Math.cos(angle), y: radius * Math.sin(angle) };
}

/** Od nejsevernější hvězdy vždy k nejbližší další, takže se čáry kříží co nejméně. */
function connect(stars: Star[]): Star[] {
	const rest = [...stars].sort((a, b) => a.y - b.y);
	const path = rest.splice(0, 1);
	while (rest.length) {
		const { x, y } = path[path.length - 1];
		let nearest = 0;
		rest.forEach((star, index) => {
			const current = rest[nearest];
			if (Math.hypot(star.x - x, star.y - y) < Math.hypot(current.x - x, current.y - y))
				nearest = index;
		});
		path.push(...rest.splice(nearest, 1));
	}
	return path;
}

const categoryOf = (entry: Entry) => (entry.kind === 'own' ? entry.category : undefined);

/**
 * Každé heslo je hvězda, hesla jedné kategorie tvoří souhvězdí ve vlastní výseči. Hvězda se pohne,
 * jen když se změní výběr kreslených souhvězdí.
 */
export function chartStars(entries: Entry[]): { stars: Star[]; constellations: Constellation[] } {
	const shown = entries.slice(0, MAX_STARS);
	const groups = new Map<string, { name: string; count: number }>();
	for (const entry of shown) {
		const category = categoryOf(entry);
		if (!category) continue;
		const count = (groups.get(category.id)?.count ?? 0) + 1;
		groups.set(category.id, { name: category.name, count });
	}
	const drawn = [...groups]
		.filter(([, { count }]) => count > 1)
		.sort((a, b) => b[1].count - a[1].count || a[0].localeCompare(b[0]))
		.slice(0, MAX_CONSTELLATIONS)
		.map(([id]) => id)
		.sort();

	const slice = (2 * Math.PI) / Math.max(drawn.length, 1);
	const members = new Map<string, Star[]>(drawn.map((id) => [id, []]));
	const stars = shown.map((entry) => {
		const id = categoryOf(entry)?.id;
		const own = id === undefined ? undefined : members.get(id);
		// Okraj výseče zůstává volný, aby se sousední souhvězdí nedotýkala
		const sector = own
			? { from: (drawn.indexOf(id!) + 0.12) * slice - Math.PI / 2, width: slice * 0.76 }
			: WHOLE;
		const star = toStar(entry, sector);
		own?.push(star);
		return star;
	});
	const constellations = drawn.map((id) => ({
		name: groups.get(id)!.name,
		stars: connect(members.get(id)!.slice(0, MAX_LINES))
	}));
	return { stars, constellations };
}
