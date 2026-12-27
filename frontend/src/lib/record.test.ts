import { describe, expect, it } from 'vitest';
import { MAX_HISTORY, keepOldPassword, readMeta, readSecret } from './record.ts';

describe('record', () => {
	it('opens records saved before the new fields existed', () => {
		expect(readMeta({ title: 'Git', username: 'jan', url: 'https://git.example/' })).toEqual({
			title: 'Git',
			username: 'jan',
			urls: ['https://git.example/'],
			hasTotp: false,
			shareExtras: false
		});
		expect(readMeta({ title: 'Git', username: '', url: '' }).urls).toEqual([]);
		expect(readSecret({ password: 'x' })).toEqual({
			password: 'x',
			notes: '',
			fields: [],
			totp: '',
			history: []
		});
	});

	it('survives nonsense from another user', () => {
		expect(readMeta({ title: { a: 1 }, urls: [1, null, 'https://a.b/'] })).toMatchObject({
			title: '',
			urls: ['https://a.b/']
		});
		expect(readMeta(null).title).toBe('');
		expect(readSecret({ password: 5, fields: 'x', history: [null] })).toMatchObject({
			password: '',
			fields: [],
			history: [{ password: '', changedAt: '' }]
		});
		expect(readSecret({ fields: [{ label: 'PIN', value: '1', hidden: 'yes' }] }).fields).toEqual([
			{ label: 'PIN', value: '1', hidden: false }
		]);
	});

	it('keeps only the latest old passwords and only real changes', () => {
		const now = new Date('2026-01-02T03:04:05Z');
		const secret = readSecret({
			password: 'nové',
			history: Array.from({ length: MAX_HISTORY }, (_, i) => ({ password: `${i}`, changedAt: '' }))
		});
		const history = keepOldPassword(secret, 'ještě novější', now);
		expect(history).toHaveLength(MAX_HISTORY);
		expect(history[0]).toEqual({ password: 'nové', changedAt: now.toISOString() });
		expect(keepOldPassword(secret, 'nové', now)).toBe(secret.history);
		expect(keepOldPassword(readSecret({}), 'první', now)).toEqual([]);
	});
});
