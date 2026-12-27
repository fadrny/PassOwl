// Vercel přijme tělo požadavku nejvýše 4,5 MB
export const MAX_AVATAR_BYTES = 4 * 1024 * 1024;
export const AVATAR_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

const startsWith = (bytes: Uint8Array, signature: number[], offset = 0) =>
	signature.every((byte, index) => bytes[offset + index] === byte);

/** Pozná formát podle obsahu, typ uvedený prohlížečem lze podvrhnout. */
export function isAllowedImage(bytes: Uint8Array): boolean {
	const png = startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
	const jpeg = startsWith(bytes, [0xff, 0xd8, 0xff]);
	const webp =
		startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8);
	return png || jpeg || webp;
}
