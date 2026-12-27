import { v2 as cloudinary } from 'cloudinary';
import { PUBLIC_API_URL } from '$app/env/public';
import {
	SECRET_CLOUDINARY_API_KEY,
	SECRET_CLOUDINARY_API_SECRET,
	SECRET_CLOUDINARY_CLOUD_NAME
} from '$app/env/private';
import { MAX_AVATAR_BYTES, isAllowedImage } from '#lib/utils/image.ts';
import type { RequestHandler } from './$types';

const fail = (status: number, error: string) => Response.json({ error }, { status });

/** Ověří token u backendu a vrátí ID uživatele. */
async function getUserId(request: Request, fetch: typeof globalThis.fetch): Promise<number | null> {
	const authorization = request.headers.get('authorization');
	if (!authorization?.startsWith('Bearer ')) return null;

	const response = await fetch(`${PUBLIC_API_URL}/users/me`, { headers: { authorization } });
	if (!response.ok) return null;

	const { id } = await response.json();
	return Number.isSafeInteger(id) ? id : null;
}

function upload(bytes: Uint8Array, userId: number): Promise<string> {
	return new Promise((resolve, reject) => {
		cloudinary.uploader
			.upload_stream(
				{
					folder: 'passowl/avatars',
					// Jeden soubor na uživatele, nové nahrání přepíše předchozí
					public_id: `avatar_${userId}`,
					overwrite: true,
					invalidate: true,
					resource_type: 'image',
					format: 'webp',
					transformation: [
						{ width: 200, height: 200, crop: 'fill', gravity: 'face' },
						{ quality: 'auto' }
					]
				},
				(error, result) => {
					if (error || !result) reject(error ?? new Error('Cloudinary returned no result'));
					else resolve(result.secure_url);
				}
			)
			.end(Buffer.from(bytes));
	});
}

function configure(): boolean {
	if (
		!SECRET_CLOUDINARY_CLOUD_NAME ||
		!SECRET_CLOUDINARY_API_KEY ||
		!SECRET_CLOUDINARY_API_SECRET
	) {
		return false;
	}
	cloudinary.config({
		cloud_name: SECRET_CLOUDINARY_CLOUD_NAME,
		api_key: SECRET_CLOUDINARY_API_KEY,
		api_secret: SECRET_CLOUDINARY_API_SECRET
	});
	return true;
}

export const POST: RequestHandler = async ({ request, fetch }) => {
	if (!configure()) return fail(503, 'Nahrávání obrázků není nastaveno');

	try {
		const userId = await getUserId(request, fetch);
		if (userId === null) return fail(401, 'Nejste přihlášeni');

		if (Number(request.headers.get('content-length')) > MAX_AVATAR_BYTES + 10_000) {
			return fail(413, 'Obrázek je příliš velký (max 4 MB)');
		}

		const file = (await request.formData()).get('avatar');
		if (!(file instanceof File) || file.size === 0) return fail(400, 'Nebyl vybrán žádný soubor');
		if (file.size > MAX_AVATAR_BYTES) return fail(413, 'Obrázek je příliš velký (max 4 MB)');

		const bytes = new Uint8Array(await file.arrayBuffer());
		if (!isAllowedImage(bytes)) return fail(400, 'Povoleny jsou pouze obrázky PNG, JPEG a WebP');

		return Response.json({ url: await upload(bytes, userId) });
	} catch (error) {
		console.error('Avatar upload failed:', error instanceof Error ? error.message : error);
		return fail(500, 'Chyba při nahrávání obrázku');
	}
};

/** Smaže obrázek přihlášeného uživatele, volá se před smazáním účtu. */
export const DELETE: RequestHandler = async ({ request, fetch }) => {
	if (!configure()) return fail(503, 'Obrázky nejsou nastaveny');

	try {
		const userId = await getUserId(request, fetch);
		if (userId === null) return fail(401, 'Nejste přihlášeni');

		const { result } = await cloudinary.uploader.destroy(`passowl/avatars/avatar_${userId}`, {
			invalidate: true
		});
		if (result !== 'ok' && result !== 'not found') return fail(502, 'Obrázek se nepodařilo smazat');
		return new Response(null, { status: 204 });
	} catch (error) {
		console.error('Avatar deletion failed:', error instanceof Error ? error.message : error);
		return fail(500, 'Obrázek se nepodařilo smazat');
	}
};
