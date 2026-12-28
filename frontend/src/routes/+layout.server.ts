import type { LayoutServerLoad } from './$types';

/** Obraz pro první zobrazení, vybírá ho hooks.server.ts. */
export const load: LayoutServerLoad = ({ locals }) => ({
	picture: locals.picture,
	turn: Math.floor(Math.random() * 360)
});
