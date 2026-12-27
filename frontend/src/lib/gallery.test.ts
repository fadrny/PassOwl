import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GUARDIANS, HOSTS, SKIES, pickNext, pickThing } from './gallery.ts';

const at = (value: number) => () => value;

describe('pickNext', () => {
	it('never repeats the previous picture', () => {
		for (const { name } of GUARDIANS) {
			for (let i = 0; i < 20; i++) {
				expect(pickNext(GUARDIANS, name, at(i / 20)).name).not.toBe(name);
			}
		}
	});

	it('reaches every other picture', () => {
		const seen = new Set(
			Array.from({ length: 100 }, (_, i) => pickNext(GUARDIANS, 'medusa', at(i / 100)).name)
		);
		expect(seen.size).toBe(GUARDIANS.length - 1);
	});

	it('copes with an unknown or missing previous picture and with a single choice', () => {
		expect(pickNext(GUARDIANS, null, at(0))).toBe(GUARDIANS[0]);
		expect(pickNext(GUARDIANS, 'removed', at(0.999))).toBe(GUARDIANS.at(-1));
		expect(pickNext([SKIES[0]], SKIES[0].name, at(0.5))).toBe(SKIES[0]);
	});
});

it('alternates the drawings of empty places without storing anything', () => {
	const first = pickThing(['key', 'padlock']);
	const second = pickThing(['key', 'padlock']);
	expect(second).not.toBe(first);
	expect(pickThing(['key', 'padlock'])).toBe(first);
	expect(pickThing(['hands'])).toBe('hands');
});

describe('the collection', () => {
	it.each([...GUARDIANS, ...HOSTS])('$name has all its plates and its scene', ({ name }) => {
		for (const file of [`${name}.png`, `${name}-gold.png`, `${name}.mp4`]) {
			expect(existsSync(`static/print/${file}`), file).toBe(true);
		}
	});

	it('says which pictures are generated', () => {
		const generated = [...GUARDIANS, ...HOSTS].filter(({ caption }) => caption.includes('Firefly'));
		expect(generated.map(({ name }) => name).sort()).toEqual(
			['argus', 'cerberus', 'janus', 'nyx', 'sphinx', 'urania'].sort()
		);
	});
});
