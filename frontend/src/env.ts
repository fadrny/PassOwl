import { defineEnvVars } from '@sveltejs/kit/env';

function apiUrl(value: string | undefined): string {
	const url = new URL(value || 'http://localhost:8000');
	const local = ['localhost', '127.0.0.1'].includes(url.hostname);
	if (url.protocol !== 'https:' && !local) {
		throw new Error('PUBLIC_API_URL must use https');
	}
	return url.origin;
}

export const variables = defineEnvVars({
	PUBLIC_API_URL: { public: true, schema: apiUrl }
});
