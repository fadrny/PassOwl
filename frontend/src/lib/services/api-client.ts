import { PUBLIC_API_URL } from '$app/env/public';
import { Api } from './api.ts';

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
		const response = await fetch(input, init);
		// Při přihlášení a obnově znamená 401 špatné údaje, ne konec relace
		const signingIn = /\/auth\/(login|recovery)/.test(String(input));
		if (response.status === 401 && !signingIn) onUnauthorized();
		return response;
	}
});
