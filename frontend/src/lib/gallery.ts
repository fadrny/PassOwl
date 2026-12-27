import type { Plates } from './living.ts';
import { printUrl } from './prints.ts';

export interface Artwork extends Plates {
	name: string;
	caption: string;
	/** Nejmenší šířka tisku v bodech stránky: v pruhu nahoře na telefonu a vedle formuláře. Plochu zakryje vždy celou. */
	narrow: number;
	wide: number;
	/** Která část zůstane vidět, stejně jako u background-position. */
	narrowAt: [number, number];
	wideAt: [number, number];
	/** Pauza mezi pohyby v sekundách. */
	rest?: number;
}

const statue = { width: 440, height: 550, narrow: 440, wide: 880, rest: 6 };
const engraving = { width: 776, height: 1060, narrow: 480, wide: 776, lines: true };

/** Zamčený trezor hlídají bytosti, přes které se nikdo nepovolaný nedostal. */
export const GUARDIANS: Artwork[] = [
	{
		...statue,
		name: 'medusa',
		caption: 'Antonio Canova, Hlava Medúzy, 1806–1807',
		narrowAt: [50, 53],
		wideAt: [50, 75]
	},
	{
		...statue,
		name: 'argus',
		caption: 'Argos, strážce se sto očima',
		narrowAt: [50, 37],
		wideAt: [50, 25]
	},
	{
		...statue,
		name: 'janus',
		caption: 'Janus, bůh bran a dveří',
		narrowAt: [50, 42],
		wideAt: [50, 45]
	},
	{
		...statue,
		name: 'cerberus',
		caption: 'Kerberos, hlídač podsvětí',
		narrowAt: [50, 30],
		wideAt: [50, 28]
	},
	{
		...statue,
		name: 'sphinx',
		caption: 'Sfinga, která pustí jen toho, kdo zná odpověď',
		narrowAt: [50, 33],
		wideAt: [50, 22]
	}
];

/** Nové uživatele vítají bohyně, které bdí v noci. */
export const HOSTS: Artwork[] = [
	{
		name: 'athena',
		caption: 'Jan Saenredam podle Hendricka Goltzia, Pallas Athéna, kolem 1595',
		width: 1240,
		height: 906,
		lines: true,
		moon: [1071, 270, 96],
		narrow: 620,
		wide: 1240,
		narrowAt: [88, 46],
		wideAt: [72, 0]
	},
	{
		...engraving,
		name: 'urania',
		caption: 'Úrania, múza hvězdářů',
		moon: [509, 103, 90],
		narrowAt: [50, 10],
		wideAt: [50, 0]
	},
	{
		...engraving,
		name: 'nyx',
		caption: 'Nyx, bohyně noci',
		moon: [526, 354, 169],
		narrowAt: [50, 30],
		wideAt: [50, 20]
	}
];

/** Dvě poloviny Dürerovy mapy oblohy z roku 1515. */
export const SKIES = [{ name: 'sky-south' }, { name: 'sky-north' }];

/** Náhodný výběr, který nikdy neopakuje ten předchozí. */
export function pickNext<T extends { name: string }>(
	choices: readonly T[],
	last: string | null,
	random: () => number = Math.random
): T {
	const fresh = choices.filter(({ name }) => name !== last);
	const from = fresh.length > 0 ? fresh : choices;
	return from[Math.floor(random() * from.length)];
}

const shown = new Map<string, string>();

/** Rytina pro prázdné místo v trezoru. Do prohlížeče se nic neukládá, prozradilo by to, co je prázdné. */
export function pickThing<T extends string>(things: readonly T[]): T {
	const place = things.join();
	const { name } = pickNext(
		things.map((name) => ({ name })),
		shown.get(place) ?? null
	);
	shown.set(place, name);
	return name;
}

export type Room = 'guardian' | 'host' | 'sky';
const ROOMS: Record<Room, readonly { name: string }[]> = {
	guardian: GUARDIANS,
	host: HOSTS,
	sky: SKIES
};

/** Co kde viselo minule, si pamatuje cookie. Pozná se z ní jen název obrázku. */
export const artCookie = (room: Room) => `passowl-art-${room}`;
export const ART_COOKIE_SECONDS = 365 * 24 * 3600;

/** Který obraz patří na stránku, kterou si prohlížeč právě otevírá. */
export function roomAt(path: string): Room | null {
	if (path === '/') return 'sky';
	if (path === '/register' || path === '/recovery') return 'host';
	return path === '/login' || path.startsWith('/dashboard') ? 'guardian' : null;
}

export const pickFor = (room: Room, last: string | null) => pickNext(ROOMS[room], last).name;

/** Desky, které jsou na stránce vidět hned. Ostatní dodá až JavaScript. */
export function firstPlates(room: Room, name: string): { name: string; dark?: boolean }[] {
	if (room !== 'sky') return [{ name }];
	return [
		{ name },
		{ name: 'owl-paper' },
		{ name: 'owl', dark: false },
		{ name: 'owl-night', dark: true }
	];
}

/**
 * Obraz pro první zobrazení vybral server (hooks.server.ts), aby byl na stránce hned. Další už
 * vybírá prohlížeč a stahuje je předem, takže se na ně taky nečeká.
 */
export const visit = { arriving: true };
const prepared = new Map<Room, string>();

export function prepare(room: Room) {
	if (prepared.has(room)) return;
	const last = document.cookie.match(new RegExp(`${artCookie(room)}=([\\w-]+)`))?.[1] ?? null;
	const name = pickFor(room, last);
	prepared.set(room, name);
	for (const plate of firstPlates(room, name)) void preload(plate.name);
}

/** Pověsí připravený obraz a zapamatuje si ho, aby příště visel jiný. */
export function hang(room: Room): string {
	prepare(room);
	const name = prepared.get(room)!;
	prepared.delete(room);
	const secure = location.protocol === 'https:' ? '; secure' : '';
	document.cookie = `${artCookie(room)}=${name}; path=/; max-age=${ART_COOKIE_SECONDS}; samesite=lax${secure}`;
	return name;
}

/** Stáhne a dekóduje tisk předem, aby se neodkryl prázdný papír. */
async function preload(name: string) {
	const image = new Image();
	// Masky v CSS se stahují v režimu CORS, jinak by se soubor stahoval dvakrát
	image.crossOrigin = 'anonymous';
	image.src = printUrl(`${name}.png`);
	await image.decode().catch(() => {});
}
