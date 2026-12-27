import { errorMessage } from '#lib/utils/errors.ts';

interface ToastAction {
	label: string;
	run: () => void | Promise<void>;
}

export interface Toast {
	id: number;
	text: string;
	kind: 'info' | 'error';
	action?: ToastAction;
}

/** Krátká hlášení dole na obrazovce. Zmizí sama, chyby a možnost vrátit akci vydrží déle. */
class Toasts {
	items = $state.raw<Toast[]>([]);
	#nextId = 1;
	#timers: Record<number, ReturnType<typeof setTimeout>> = {};

	show(text: string, action?: ToastAction) {
		this.#add({ text, kind: 'info', action }, action ? 10_000 : 4_000);
	}

	error(error: unknown, fallback: string) {
		this.#add({ text: errorMessage(error, fallback), kind: 'error' }, 8_000);
	}

	dismiss(id: number) {
		clearTimeout(this.#timers[id]);
		delete this.#timers[id];
		this.items = this.items.filter((item) => item.id !== id);
	}

	clear() {
		for (const { id } of this.items) this.dismiss(id);
	}

	#add(toast: Omit<Toast, 'id'>, duration: number) {
		const id = this.#nextId++;
		// Opakované kopírování nemá vršit stejná hlášení na sebe
		const others = this.items.filter((item) => item.text !== toast.text).slice(-2);
		this.items = [...others, { ...toast, id }];
		this.#timers[id] = setTimeout(() => this.dismiss(id), duration);
	}
}

export const toasts = new Toasts();
