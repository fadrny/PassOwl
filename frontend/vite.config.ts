import adapter from '@sveltejs/adapter-vercel';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => {
	// The policy is fixed at build time, so PUBLIC_API_URL has to be set for the build too.
	const apiUrl = loadEnv(mode, process.cwd(), 'PUBLIC_').PUBLIC_API_URL || 'http://localhost:8000';
	const hosted = Boolean(process.env.VERCEL || process.env.CI);

	return {
		plugins: [
			tailwindcss(),
			sveltekit({
				preprocess: vitePreprocess(),
				// The adapter creates symlinks, which Windows refuses without developer mode.
				adapter: hosted ? adapter({ runtime: 'nodejs22.x' }) : undefined,
				csp: {
					mode: 'auto',
					directives: {
						'default-src': ['none'],
						'manifest-src': ['self'],
						'script-src': ['self'],
						'style-src': ['self'],
						'style-src-attr': ['unsafe-inline'],
						'media-src': ['self'],
						'img-src': ['self', 'data:', 'https://res.cloudinary.com'],
						'font-src': ['self'],
						'connect-src': ['self', new URL(apiUrl).origin as `${string}.${string}`],
						'form-action': ['self'],
						'base-uri': ['none'],
						'frame-ancestors': ['none']
					}
				}
			})
		],
		test: { include: ['src/**/*.test.ts'] }
	};
});
