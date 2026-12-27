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
	/** Střed účaří popisku. */
	label: { x: number; y: number };
}

export interface StarChart {
	stars: Star[];
	constellations: Constellation[];
	/** Zvětšení hvězd. Pár hvězd by na prázdné obloze bylo sotva vidět, stovky by se slily. */
	scale: number;
}

/** Mapa má poloměr 100 a střed v nule. */
const INNER = 14;
const OUTER = 76;
const MAX_STARS = 300;
const MAX_CONSTELLATIONS = 5;
const MAX_LINES = 12;
const MAX_NAME = 18;
/** Hvězda si vybírá z několika míst a bere první, kde má kolem sebe volno. */
const PLACES = 16;
const GAP = 15;
/** Poloměr hvězdy při zvětšení 1 a rozměry popisku, vše v jednotkách mapy. */
const STAR_RADIUS = 4.5;
const LETTER_WIDTH = 3.9;
const LABEL_HEIGHT = 6.5;
const LABEL_LIMIT = 86;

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

function place(key: string, attempt: number, { from, width }: Sector) {
	const angle = from + fraction(`${key}:angle:${attempt}`) * width;
	// Odmocnina rozloží hvězdy po ploše rovnoměrně, jinak by se tlačily u středu
	const radius = Math.sqrt(
		INNER ** 2 + fraction(`${key}:radius:${attempt}`) * (OUTER ** 2 - INNER ** 2)
	);
	return { x: radius * Math.cos(angle), y: radius * Math.sin(angle) };
}

function toStar({ key, favorite }: Entry, sector: Sector, placed: Star[]): Star {
	let best = { x: 0, y: 0 };
	let bestRoom = -1;
	for (let attempt = 0; attempt < PLACES && bestRoom < GAP; attempt++) {
		const spot = place(key, attempt, sector);
		const room = Math.min(GAP, ...placed.map(({ x, y }) => Math.hypot(x - spot.x, y - spot.y)));
		if (room > bestRoom) [best, bestRoom] = [spot, room];
	}
	return { key, favorite, ...best };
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

interface Box {
	left: number;
	right: number;
	top: number;
	bottom: number;
}

const overlaps = (a: Box, b: Box) =>
	a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** Popisek patří těsně k některé hvězdě souhvězdí, ale žádnou nezakrývá a nepřečnívá přes okraj. */
function placeLabel(name: string, own: Star[], stars: Star[], labels: Box[], scale: number) {
	const half = (name.length * LETTER_WIDTH) / 2;
	const radius = STAR_RADIUS * scale;
	const occupied = [
		...labels,
		...stars.map(({ x, y }) => ({
			left: x - radius,
			right: x + radius,
			top: y - radius,
			bottom: y + radius
		}))
	];
	let best = { x: 0, y: 0 };
	let bestBox: Box = { left: 0, right: 0, top: 0, bottom: 0 };
	let bestCost = Infinity;
	for (const star of own) {
		for (const [x, y] of [
			[star.x, star.y - radius - 1],
			[star.x, star.y + radius + LABEL_HEIGHT + 1],
			[star.x + radius + half + 1, star.y + LABEL_HEIGHT / 2],
			[star.x - radius - half - 1, star.y + LABEL_HEIGHT / 2]
		]) {
			const box = { left: x - half, right: x + half, top: y - LABEL_HEIGHT, bottom: y };
			const reach = Math.hypot(Math.max(-box.left, box.right), Math.max(-box.top, box.bottom));
			const cost =
				occupied.filter((other) => overlaps(box, other)).length + Math.max(0, reach - LABEL_LIMIT);
			if (cost < bestCost) [best, bestBox, bestCost] = [{ x, y }, box, cost];
		}
	}
	labels.push(bestBox);
	return best;
}

const categoryOf = (entry: Entry) => (entry.kind === 'own' ? entry.category : undefined);

/**
 * Každé heslo je hvězda, hesla jedné kategorie tvoří souhvězdí ve vlastní výseči. Hvězda zůstává
 * na místě, dokud se nezmění výběr kreslených souhvězdí nebo jí jiná nezabere místo.
 */
export function chartStars(entries: Entry[]): StarChart {
	// Pevné pořadí, aby na pořadí v seznamu nezáleželo
	const shown = entries
		.slice(0, MAX_STARS)
		.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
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
	const stars: Star[] = [];
	for (const entry of shown) {
		const id = categoryOf(entry)?.id;
		const own = id === undefined ? undefined : members.get(id);
		// Okraj výseče zůstává volný, aby se sousední souhvězdí nedotýkala
		const sector = own
			? { from: (drawn.indexOf(id!) + 0.12) * slice - Math.PI / 2, width: slice * 0.76 }
			: WHOLE;
		const star = toStar(entry, sector, stars);
		own?.push(star);
		stars.push(star);
	}
	const scale = Math.max(1, 2.2 - stars.length / 25);
	const labels: Box[] = [];
	const constellations = drawn.map((id) => {
		const full = groups.get(id)!.name;
		const name = full.length > MAX_NAME ? `${full.slice(0, MAX_NAME - 1)}…` : full;
		const path = connect(members.get(id)!.slice(0, MAX_LINES));
		return { name, stars: path, label: placeLabel(name, path, stars, labels, scale) };
	});
	return { stars, constellations, scale };
}
