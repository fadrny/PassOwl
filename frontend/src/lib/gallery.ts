import type { Plates } from './living.ts';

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

const FIREFLY = 'Vytvořeno v Adobe Firefly.';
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
		caption: `Argos, strážce se sto očima. ${FIREFLY}`,
		narrowAt: [50, 37],
		wideAt: [50, 25]
	},
	{
		...statue,
		name: 'janus',
		caption: `Janus, bůh bran a dveří. ${FIREFLY}`,
		narrowAt: [50, 42],
		wideAt: [50, 45]
	},
	{
		...statue,
		name: 'cerberus',
		caption: `Kerberos, hlídač podsvětí. ${FIREFLY}`,
		narrowAt: [50, 30],
		wideAt: [50, 28]
	},
	{
		...statue,
		name: 'sphinx',
		caption: `Sfinga, která pustí jen toho, kdo zná odpověď. ${FIREFLY}`,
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
		caption: `Úrania, múza hvězdářů. ${FIREFLY}`,
		moon: [509, 103, 90],
		narrowAt: [50, 10],
		wideAt: [50, 0]
	},
	{
		...engraving,
		name: 'nyx',
		caption: `Nyx, bohyně noci. ${FIREFLY}`,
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

/** Co viselo u dveří minule, si pamatuje prohlížeč. Pozná se z toho jen název obrázku. */
export function hang<T extends { name: string }>(
	room: 'guardian' | 'host' | 'sky',
	choices: readonly T[]
): T {
	const key = `passowl:art:${room}`;
	let last: string | null = null;
	try {
		last = localStorage.getItem(key);
	} catch {
		// Zablokované úložiště: výběr je prostě náhodný
	}
	const next = pickNext(choices, last);
	try {
		localStorage.setItem(key, next.name);
	} catch {
		// Totéž
	}
	return next;
}

/** Stáhne tisk předem, aby se neodkryl prázdný papír. */
export async function preload(...names: string[]) {
	await Promise.all(
		names.map((name) => {
			const image = new Image();
			// Masky v CSS se stahují v režimu CORS, jinak by se soubor stahoval dvakrát
			image.crossOrigin = 'anonymous';
			image.src = `/print/${name}.png`;
			return image.decode().catch(() => {});
		})
	);
}
