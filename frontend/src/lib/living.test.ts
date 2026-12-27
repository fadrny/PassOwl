import { describe, expect, it } from 'vitest';
import { GOLD, INK, createPrinter } from './living.ts';

const SIZE = 64;

function frame(shade: (x: number, y: number) => number) {
	const pixels = new Uint8ClampedArray(SIZE * SIZE * 4);
	for (let i = 0; i < SIZE * SIZE; i++) pixels[i * 4] = shade(i % SIZE, Math.floor(i / SIZE));
	return pixels;
}

const share = (dots: Uint8Array, kind: number) =>
	dots.filter((dot) => dot === kind).length / dots.length;

describe('createPrinter', () => {
	it('keeps black empty and white full', () => {
		expect(share(createPrinter({ width: SIZE, height: SIZE })(frame(() => 0)), INK)).toBe(0);
		expect(share(createPrinter({ width: SIZE, height: SIZE })(frame(() => 255)), INK)).toBe(1);
	});

	it('turns grey into a matching density of dots', () => {
		const print = (grey: number) =>
			share(createPrinter({ width: SIZE, height: SIZE })(frame(() => grey)), INK);
		expect(print(128)).toBeGreaterThan(0.4);
		expect(print(128)).toBeLessThan(0.6);
		expect(print(90)).toBeLessThan(print(128));
		expect(print(170)).toBeGreaterThan(print(128));
	});

	it('holds the grain still when the picture only flickers a little', () => {
		const printer = createPrinter({ width: SIZE, height: SIZE });
		const before = printer(frame((x, y) => 2 * x + y)).slice();
		const after = printer(frame((x, y) => 2 * x + y + ((x * 7 + y * 13) % 5) - 2));
		const changed = after.filter((dot, i) => dot !== before[i]).length / after.length;
		expect(changed).toBeLessThan(0.05);
	});

	it('prints only the bright part of the moon in gold', () => {
		const printer = createPrinter({
			width: SIZE,
			height: SIZE,
			lines: true,
			moon: [32, 32, 10]
		});
		// The lower half of the moon is hidden behind a grey cloud
		const dots = printer(frame((x, y) => (y > 32 ? 180 : 250)));
		expect(dots[30 * SIZE + 32]).toBe(GOLD);
		expect(dots[36 * SIZE + 32]).toBe(INK);
		expect(dots[5 * SIZE + 5]).toBe(INK);
	});
});
