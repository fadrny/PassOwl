import { beforeEach, describe, expect, it, vi } from 'vitest';

const uploads = vi.hoisted(() => [] as { public_id: string }[]);
const deleted = vi.hoisted(() => [] as string[]);
vi.mock('$app/env/public', () => ({ PUBLIC_API_URL: 'https://api.example' }));
vi.mock('$app/env/private', () => ({
	SECRET_CLOUDINARY_CLOUD_NAME: 'demo',
	SECRET_CLOUDINARY_API_KEY: 'key',
	SECRET_CLOUDINARY_API_SECRET: 'secret'
}));
vi.mock('cloudinary', () => ({
	v2: {
		config: () => {},
		uploader: {
			destroy: async (id: string) => {
				deleted.push(id);
				return { result: 'ok' };
			},
			upload_stream: (
				options: { public_id: string },
				done: (error: null, result: object) => void
			) => ({
				end: () => {
					uploads.push(options);
					done(null, { secure_url: `https://res.cloudinary.com/demo/${options.public_id}.webp` });
				}
			})
		}
	}
}));

const { DELETE, POST } = await import('./+server.ts');
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2]);

async function post(content: Uint8Array | string, token?: string) {
	const body = new FormData();
	body.append('avatar', new File([content as BlobPart], 'a.png', { type: 'image/png' }));
	const request = new Request('https://app.example/api/upload-avatar', {
		method: 'POST',
		body,
		headers: token ? { authorization: `Bearer ${token}` } : {}
	});
	const fetch = async (_url: string, init: { headers: { authorization: string } }) =>
		init.headers.authorization === 'Bearer good'
			? Response.json({ id: 7 })
			: new Response('', { status: 401 });
	return POST({ request, fetch } as unknown as Parameters<typeof POST>[0]);
}

it('deletes only the avatar of the signed-in user', async () => {
	const remove = (token: string) => {
		const request = new Request('https://app.example/api/upload-avatar', {
			method: 'DELETE',
			headers: { authorization: `Bearer ${token}` }
		});
		const fetch = async () =>
			token === 'good' ? Response.json({ id: 7 }) : new Response('', { status: 401 });
		return DELETE({ request, fetch } as unknown as Parameters<typeof DELETE>[0]);
	};
	expect((await remove('forged')).status).toBe(401);
	expect(deleted).toEqual([]);
	expect((await remove('good')).status).toBe(204);
	expect(deleted).toEqual(['passowl/avatars/avatar_7']);
});

describe('avatar upload', () => {
	beforeEach(() => void (uploads.length = 0));

	it('refuses anonymous and invalid sessions', async () => {
		expect((await post(PNG)).status).toBe(401);
		expect((await post(PNG, 'forged')).status).toBe(401);
		expect(uploads).toHaveLength(0);
	});

	it('refuses files that only claim to be images', async () => {
		expect((await post('<svg onload="alert(1)"/>', 'good')).status).toBe(400);
		expect(uploads).toHaveLength(0);
	});

	it('refuses oversized files', async () => {
		expect((await post(new Uint8Array(4 * 1024 * 1024 + 1), 'good')).status).toBe(413);
	});

	it('stores one file per user', async () => {
		expect((await post(PNG, 'good')).status).toBe(200);
		expect(uploads[0].public_id).toBe('avatar_7');
	});
});
