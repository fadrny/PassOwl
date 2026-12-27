import { describe, expect, it } from 'vitest';
import type { Entry } from './entries.ts';
import { chartStars } from './star-chart.ts';

const entry = (key: string, category?: string, favorite = false) =>
	({
		key,
		favorite,
		kind: 'own',
		category: category && { id: category, name: category }
	}) as Entry;

describe('star chart', () => {
	it('keeps a star in the same place while other passwords come and go', () => {
		const alone = chartStars([entry('a')]).stars[0];
		const among = chartStars([entry('c'), entry('b', 'x', true), entry('a')]).stars[2];
		expect(among).toMatchObject({ x: alone.x, y: alone.y });
	});

	it('spreads stars over the chart and never over its edge', () => {
		const { stars } = chartStars(Array.from({ length: 300 }, (_, i) => entry(`own:${i}`)));
		const distances = stars.map(({ x, y }) => Math.hypot(x, y));
		expect(Math.min(...distances)).toBeGreaterThanOrEqual(14);
		expect(Math.max(...distances)).toBeLessThanOrEqual(76);
		for (const [sx, sy] of [
			[1, 1],
			[1, -1],
			[-1, 1],
			[-1, -1]
		]) {
			const quarter = stars.filter(({ x, y }) => x * sx > 0 && y * sy > 0).length;
			expect(quarter).toBeGreaterThan(45);
			expect(quarter).toBeLessThan(105);
		}
	});

	it('joins passwords of one category, each of them once', () => {
		const { constellations } = chartStars([
			entry('1', 'Práce'),
			entry('2', 'Práce'),
			entry('3', 'Práce'),
			entry('4', 'Doma'),
			entry('5')
		]);
		expect(constellations).toHaveLength(1);
		expect(constellations[0].name).toBe('Práce');
		expect(constellations[0].stars.map(({ key }) => key).sort()).toEqual(['1', '2', '3']);
	});

	it('keeps constellations apart', () => {
		const { constellations } = chartStars(
			Array.from({ length: 40 }, (_, i) => entry(`own:${i}`, `category-${i % 4}`))
		);
		const quarters = constellations.map(
			({ stars }) => new Set(stars.map(({ x, y }) => `${x > 0}${y > 0}`))
		);
		expect(quarters.every((quarter) => quarter.size === 1)).toBe(true);
		expect(new Set(quarters.flatMap((quarter) => [...quarter])).size).toBe(4);
	});

	it('draws an empty sky for an empty vault', () => {
		expect(chartStars([])).toEqual({ stars: [], constellations: [] });
	});
});
