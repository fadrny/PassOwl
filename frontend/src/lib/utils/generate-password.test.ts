import { describe, expect, it } from 'vitest';
import { generatePassphrase, generatePassword } from './generate-password.ts';
import { checkStrength } from './password-strength.ts';

describe('generatePassword', () => {
	it('follows the options', () => {
		for (let i = 0; i < 200; i++) {
			const full = generatePassword({ length: 12, digits: true, symbols: true });
			expect(full).toHaveLength(12);
			expect(full).toMatch(/\d/);
			expect(full).toMatch(/[^a-zA-Z0-9]/);
			expect(generatePassword({ length: 64, digits: false, symbols: false })).toMatch(
				/^[a-zA-Z]{64}$/
			);
		}
	});

	it('uses characters evenly', () => {
		const counts: Record<string, number> = {};
		for (const char of generatePassword({ length: 98_000, digits: false, symbols: false })) {
			counts[char] = (counts[char] ?? 0) + 1;
		}
		const values = Object.values(counts);
		expect(values).toHaveLength(49);
		// 2000 expected per letter, standard deviation about 44
		expect(Math.min(...values)).toBeGreaterThan(1700);
		expect(Math.max(...values)).toBeLessThan(2300);
	});
});

describe('generatePassphrase', () => {
	it('gives independent words that pass as a master password', async () => {
		const phrases = await Promise.all(Array.from({ length: 50 }, () => generatePassphrase(6)));
		expect(new Set(phrases).size).toBe(50);
		for (const phrase of phrases) expect(phrase).toMatch(/^([a-z]{4,8}-){5}[a-z]{4,8}$/);
		for (const phrase of phrases) expect((await checkStrength(phrase)).ok).toBe(true);
	});
});
