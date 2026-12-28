import type { RequestEvent } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import { ART_COOKIE_SECONDS, artCookie, firstPlates, pickFor, roomAt } from '#lib/gallery.ts';
import { printUrl } from '#lib/prints.ts';

// The Content-Security-Policy itself is set in vite.config.ts.
const SECURITY_HEADERS = {
	'X-Content-Type-Options': 'nosniff',
	'X-Frame-Options': 'DENY',
	'Referrer-Policy': 'no-referrer',
	'Cross-Origin-Opener-Policy': 'same-origin',
	'Cross-Origin-Resource-Policy': 'same-origin',
	'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
	'Strict-Transport-Security': 'max-age=63072000; includeSubDomains'
};

/** Písma z prvního pohledu. Bez toho by se text nejdřív ukázal jiným písmem a pak přeskočil. */
const FIRST_FONTS = /(handjet|atkinson-hyperlegible-next)-latin-/;

/** Vybere obraz ke dveřím a řekne prohlížeči, ať ho stahuje zároveň se stránkou. */
function hangPicture(event: RequestEvent): string {
	const room = roomAt(event.url.pathname);
	if (!room || event.isDataRequest) return '';
	const cookie = artCookie(room);
	const name = pickFor(room, event.cookies.get(cookie) ?? null);
	event.locals.picture = name;
	event.cookies.set(cookie, name, {
		path: '/',
		maxAge: ART_COOKIE_SECONDS,
		sameSite: 'lax',
		httpOnly: false
	});
	return firstPlates(room, name)
		.map((plate) => ({ ...plate, url: printUrl(`${plate.name}.png`) }))
		.filter(({ url }) => !url.startsWith('data:'))
		.map(({ url, dark }) => {
			const media =
				dark === undefined ? '' : ` media="(prefers-color-scheme: ${dark ? 'dark' : 'light'})"`;
			return `<link rel="preload" as="image" href="${url}" crossorigin="anonymous"${media} />`;
		})
		.join('');
}

export const handle: Handle = async ({ event, resolve }) => {
	const plates = hangPicture(event);
	const response = await resolve(event, {
		preload: ({ type, path }) =>
			type === 'js' || type === 'css' || (type === 'font' && FIRST_FONTS.test(path)),
		transformPageChunk: ({ html }) => html.replace('<!-- plates -->', plates)
	});
	for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
		response.headers.set(name, value);
	}
	return response;
};
