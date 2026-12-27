import { defineEnvVars } from '@sveltejs/kit/env';

const optional = (value: string | undefined) => value || undefined;

function apiUrl(value: string | undefined): string {
	const url = new URL(value || 'http://localhost:8000');
	const local = ['localhost', '127.0.0.1'].includes(url.hostname);
	if (url.protocol !== 'https:' && !local) {
		throw new Error('PUBLIC_API_URL must use https');
	}
	return url.origin;
}

export const variables = defineEnvVars({
	PUBLIC_API_URL: { public: true, schema: apiUrl },
	// Avatars are switched off when any of these is missing.
	SECRET_CLOUDINARY_CLOUD_NAME: { schema: optional },
	SECRET_CLOUDINARY_API_KEY: { schema: optional },
	SECRET_CLOUDINARY_API_SECRET: { schema: optional }
});
