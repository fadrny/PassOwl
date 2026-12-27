import { session } from '#lib/session.svelte.ts';

const CLEAR_AFTER_MS = 30_000;
let timer: ReturnType<typeof setTimeout> | undefined;

function clearClipboard() {
	clearTimeout(timer);
	timer = undefined;
	navigator.clipboard.writeText('').catch(() => {
		// Prohlížeč dovolí zápis jen aktivní stránce, zkusíme to po návratu
		window.addEventListener('focus', clearClipboard, { once: true });
	});
}

/** Zkopíruje text. Tajné hodnoty za 30 sekund (nebo při zamčení) ze schránky smaže. */
export async function copyText(text: string, secret: boolean): Promise<void> {
	await navigator.clipboard.writeText(text);
	clearTimeout(timer);
	timer = secret ? setTimeout(clearClipboard, CLEAR_AFTER_MS) : undefined;
}

session.onLock(() => {
	if (timer) clearClipboard();
});
