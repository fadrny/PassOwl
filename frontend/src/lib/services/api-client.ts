import { PUBLIC_API_URL } from '$app/env/public';
import { Api } from './api.ts';
import { backend } from '#lib/backend.svelte.ts';

let onUnauthorized = () => {};

/** Zavolá se, když server odmítne token (vypršel nebo byl zneplatněn). */
export function setUnauthorizedHandler(handler: () => void) {
	onUnauthorized = handler;
}

/** Token zůstává jen v paměti, nikdy se neukládá do prohlížeče. */
export const api = new Api<string>({
	baseUrl: PUBLIC_API_URL,
	baseApiParams: { cache: 'no-store', credentials: 'omit' },
	securityWorker: (token) => (token ? { headers: { Authorization: `Bearer ${token}` } } : {}),
	customFetch: async (input, init) => {
		await backend.ready();
		const response = await fetch(input, init).catch((error) => {
			backend.lost();
			throw error;
		});
		// 502 až 504 posílá hosting, když samotný server neběží
		if (response.status >= 502 && response.status <= 504) backend.lost();
		else backend.answered();
		// Při přihlášení a obnově znamená 401 špatné údaje, ne konec relace
		const signingIn = /\/auth\/(login|recovery)/.test(String(input));
		if (response.status === 401 && !signingIn) onUnauthorized();
		return response;
	}
});
