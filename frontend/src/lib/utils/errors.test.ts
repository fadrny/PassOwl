import { describe, expect, it } from 'vitest';
import { AppError, STALE_MESSAGE, errorMessage } from './errors.ts';

describe('errorMessage', () => {
	it.each([
		[new AppError('vlastní'), 'vlastní'],
		[new TypeError('Failed to fetch'), 'Nepodařilo se připojit'],
		[{ status: 409, error: { detail: 'Changed elsewhere, load it again' } }, STALE_MESSAGE],
		[{ status: 409, error: { detail: 'This record already exists' } }, 'záloha'],
		[{ status: 422, error: { detail: [{ loc: ['body', 'meta'] }] } }, 'Neplatná hodnota: meta'],
		[{ status: 422, error: { detail: [] } }, 'záloha'],
		[{ status: 403, error: { detail: 'Not enough permissions' } }, 'nemáte oprávnění'],
		[{ status: 429 }, 'Příliš mnoho pokusů'],
		[{ status: 500, error: null }, 'záloha'],
		[new Error('internal detail'), 'záloha'],
		[undefined, 'záloha']
	])('%o', (error, expected) => {
		expect(errorMessage(error, 'záloha')).toContain(expected);
	});
});
