import { describe, expect, it } from 'vitest';
import { getApiErrorDetail } from './api.ts';

describe('getApiErrorDetail', () => {
	it('turns validation errors into text', () => {
		const error = { status: 422, error: { detail: [{ loc: ['body', 'url'], msg: 'bad' }] } };
		expect(getApiErrorDetail(error, 'x')).toBe('Neplatná hodnota: url');
	});

	it('explains throttling', () => {
		expect(getApiErrorDetail({ status: 429 }, 'x')).toContain('Příliš mnoho pokusů');
	});

	it('falls back when the server gives no detail', () => {
		expect(getApiErrorDetail({ error: { detail: [] } }, 'x')).toBe('x');
		expect(getApiErrorDetail(undefined, 'x')).toBe('x');
	});
});
