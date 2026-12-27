import { describe, expect, it } from 'vitest';
import { checkStrength } from './password-strength.ts';

describe('checkStrength', () => {
	it.each([
		'',
		'Xk9#mQ2$vL',
		'passwordpassword',
		'okurka123456',
		'aaaaaaaaaaaaaaaa',
		'marketa.marketa'
	])('refuses %j', async (password) => {
		const result = await checkStrength(password, 'marketa');
		expect(result.ok).toBe(false);
		expect(result.hint).not.toBe('');
	});

	it('accepts a long passphrase', async () => {
		expect((await checkStrength('okurka-tramvaj-7-sova-zelí', 'marketa')).ok).toBe(true);
		expect((await checkStrength('kolo mrak lampa sova', 'marketa')).ok).toBe(true);
	});
});
