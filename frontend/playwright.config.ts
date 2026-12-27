import { defineConfig } from '@playwright/test';

/**
 * Two users go through the real app in a browser. Needs the API on PUBLIC_API_URL
 * (default http://localhost:8000) with ALLOWED_ORIGINS=http://localhost:4173.
 */
export default defineConfig({
	testDir: 'e2e',
	forbidOnly: !!process.env.CI,
	fullyParallel: true,
	workers: 3,
	reporter: process.env.CI ? [['github'], ['list']] : 'list',
	timeout: 60_000,
	expect: { timeout: 10_000 },
	use: {
		baseURL: 'http://localhost:4173',
		// e.g. PW_CHANNEL=msedge uses the installed browser instead of a downloaded one
		channel: process.env.PW_CHANNEL,
		permissions: ['clipboard-read', 'clipboard-write'],
		actionTimeout: 10_000,
		screenshot: 'only-on-failure'
	},
	webServer: {
		command: 'npm run build && npm run preview -- --port 4173 --strictPort',
		url: 'http://localhost:4173',
		reuseExistingServer: !process.env.CI,
		timeout: 120_000
	}
});
