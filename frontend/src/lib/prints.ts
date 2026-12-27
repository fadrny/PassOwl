/**
 * Adresy všech desek a scén. Vite dá do jména souboru otisk obsahu, prohlížeč si ho proto nechá
 * napořád a při další návštěvě se na nic neptá. Nejmenší desky vloží rovnou do stránky.
 */
const files = import.meta.glob<string>('../print/*.{png,mp4}', {
	eager: true,
	query: '?url',
	import: 'default'
});

export const printUrl = (file: string): string => files[`../print/${file}`];
