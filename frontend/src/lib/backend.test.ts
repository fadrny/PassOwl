import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { backend } from './backend.svelte.ts';

let answers: (() => Promise<Response>)[] = [];
const up = async () => new Response('{}');
const starting = async () => new Response('', { status: 503 });
const unreachable = async () => {
	throw new TypeError('Failed to fetch');
};
const fetch = vi.fn(() => (answers.length > 1 ? answers.shift()! : answers[0])());

beforeEach(() => {
	vi.useFakeTimers();
	vi.stubGlobal('fetch', fetch);
	vi.stubGlobal('navigator', { onLine: true });
	fetch.mockClear();
	backend.answered();
	backend.lost();
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe('a sleeping server', () => {
	it('is asked once, however many requests are waiting, and not again while it is awake', async () => {
		answers = [up];
		await Promise.all([backend.ready(), backend.ready(), backend.ready()]);
		await vi.advanceTimersByTimeAsync(9 * 60_000);
		await backend.ready();
		expect(fetch).toHaveBeenCalledTimes(1);
		await vi.advanceTimersByTimeAsync(2 * 60_000);
		await backend.ready();
		expect(fetch).toHaveBeenCalledTimes(2);
	});

	it('lets requests through only after it wakes up, and says so meanwhile', async () => {
		answers = [starting, unreachable, starting, up];
		let through = false;
		const waiting = backend.ready().then(() => (through = true));
		await vi.advanceTimersByTimeAsync(1_000);
		expect(backend.status).toBe('ready');
		await vi.advanceTimersByTimeAsync(1_000);
		expect([backend.status, through]).toEqual(['waking', false]);
		await vi.advanceTimersByTimeAsync(5_000);
		await waiting;
		expect([backend.status, through]).toEqual(['ready', true]);
	});

	it('gives up after a while and can be asked again', async () => {
		answers = [unreachable];
		const failed = expect(backend.ready()).rejects.toThrow(TypeError);
		await vi.advanceTimersByTimeAsync(160_000);
		await failed;
		expect(backend.status).toBe('offline');
		answers = [up];
		await backend.ready();
		expect(backend.status).toBe('ready');
	});

	it('does not wait when this device is offline', async () => {
		vi.stubGlobal('navigator', { onLine: false });
		answers = [unreachable];
		await expect(backend.ready()).rejects.toThrow(TypeError);
		expect(backend.status).toBe('offline');
	});
});
