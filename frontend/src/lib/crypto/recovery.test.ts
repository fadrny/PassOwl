import { describe, expect, it } from 'vitest';
import { open, seal } from './envelope.ts';
import { randomBytes } from './encoding.ts';
import {
	RECOVERY_GROUPS,
	deriveRecoveryKeys,
	newRecoveryCode,
	parseRecoveryCode,
	sameGroup
} from './recovery.ts';

// Computed separately in Python. A change here would make every printed code useless.
const CODE = 'AAAQ-EAYE-AUDA-OCAJ-BIFQ-YDIO-B4IB-CEQT-CQKR-MFYY-W4U4';
const AUTH_KEY = 'zlCFWJYWX736vTqMYXaGByYA4InXm2A4nt7VrIcmAUU=';

describe('recovery code', () => {
	it('is random, complete and accepted back', async () => {
		const codes = await Promise.all(Array.from({ length: 50 }, newRecoveryCode));
		expect(new Set(codes).size).toBe(50);
		for (const code of codes) {
			expect(code.split('-')).toHaveLength(RECOVERY_GROUPS);
			expect(code).toMatch(/^([A-Z2-7]{4}-){10}[A-Z2-7]{4}$/);
			expect(await parseRecoveryCode(code)).toHaveLength(25);
		}
	});

	it('gives the same keys as in the first version', async () => {
		expect(await parseRecoveryCode(CODE)).toEqual(Uint8Array.from({ length: 25 }, (_, i) => i));
		expect((await deriveRecoveryKeys(CODE))!.authKey).toBe(AUTH_KEY);
	});

	it('forgives how it was written down', async () => {
		const sloppy = CODE.toLowerCase()
			.replaceAll('-', '  ')
			.replaceAll('o', '0')
			.replaceAll('i', '1');
		expect(await parseRecoveryCode(` ${sloppy} `)).toEqual(await parseRecoveryCode(CODE));
		expect(sameGroup('b418', 'B4IB')).toBe(true);
		expect(sameGroup('B4IC', 'B4IB')).toBe(false);
	});

	it('notices a typing mistake', async () => {
		for (let i = 0; i < CODE.length; i++) {
			if (CODE[i] === '-') continue;
			const wrong = CODE.slice(0, i) + (CODE[i] === 'X' ? 'Y' : 'X') + CODE.slice(i + 1);
			expect(await deriveRecoveryKeys(wrong)).toBeNull();
		}
		for (const text of ['', CODE.slice(0, -1), `${CODE}A`]) {
			expect(await parseRecoveryCode(text)).toBeNull();
		}
	});

	it('opens the vault key only with the right code', async () => {
		const vaultKey = randomBytes(32);
		const context = ['vault-key', 'recovery', 'jana'] as const;
		const wrapped = await seal((await deriveRecoveryKeys(CODE))!.wrapKey, vaultKey, context);
		expect(await open((await deriveRecoveryKeys(CODE))!.wrapKey, wrapped, context)).toEqual(
			vaultKey
		);
		const other = (await deriveRecoveryKeys(await newRecoveryCode()))!;
		await expect(open(other.wrapKey, wrapped, context)).rejects.toThrow();
	});
});
