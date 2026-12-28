import { PUBLIC_API_URL } from '$app/env/public';
import { toasts } from '#lib/toast.svelte.ts';

/** Server usíná po čtvrt hodině bez práce. Do deseti minut od poslední odpovědi je jistě vzhůru. */
const AWAKE_MS = 10 * 60_000;
/** Vzhůru odpoví hned, takže na delší čekání už je potřeba upozornit. */
const SLOW_MS = 1_500;
const PAUSE_MS = 2_000;
const ATTEMPT_MS = 30_000;
const GIVE_UP_MS = 150_000;

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Hlídá, jestli je server vzhůru. Každý požadavek na něj nejdřív počká, takže se nic neodešle
 * do prázdna ani dvakrát.
 */
class Backend {
	status = $state<'ready' | 'waking' | 'offline'>('ready');

	#answeredAt = -Infinity;
	#waking: Promise<void> | null = null;

	ready(): Promise<void> {
		if (Date.now() - this.#answeredAt < AWAKE_MS) return Promise.resolve();
		this.#waking ??= this.#wake().finally(() => (this.#waking = null));
		return this.#waking;
	}

	answered() {
		this.#answeredAt = Date.now();
		this.status = 'ready';
	}

	/** Spojení selhalo, příští požadavek se nejdřív zeptá. */
	lost() {
		this.#answeredAt = -Infinity;
	}

	async #wake() {
		const start = Date.now();
		const slow = setTimeout(() => (this.status = 'waking'), SLOW_MS);
		try {
			while (!(await this.#isUp())) {
				if (!navigator.onLine || Date.now() - start > GIVE_UP_MS) {
					this.status = 'offline';
					// Stejná chyba, jakou hlásí fetch bez spojení
					throw new TypeError('The server does not answer');
				}
				await pause(PAUSE_MS);
			}
			if (this.status === 'waking') toasts.show('Server je vzhůru.');
			this.answered();
		} finally {
			clearTimeout(slow);
		}
	}

	async #isUp(): Promise<boolean> {
		try {
			const response = await fetch(`${PUBLIC_API_URL}/health`, {
				cache: 'no-store',
				credentials: 'omit',
				signal: AbortSignal.timeout(ATTEMPT_MS)
			});
			return response.ok;
		} catch {
			return false;
		}
	}
}

export const backend = new Backend();
