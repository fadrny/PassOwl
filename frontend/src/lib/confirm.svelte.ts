export interface Question {
	title: string;
	text: string;
	/** Text potvrzovacího tlačítka. Říká, co se stane, ne „OK“. */
	action: string;
	danger?: boolean;
}

/** Jedna otázka na potvrzení. Vykresluje ji ConfirmDialog v kořenovém layoutu. */
class Confirmation {
	question = $state.raw<Question | null>(null);
	#resolve: ((answer: boolean) => void) | undefined;

	ask(question: Question): Promise<boolean> {
		this.answer(false);
		this.question = question;
		return new Promise((resolve) => (this.#resolve = resolve));
	}

	answer(value: boolean) {
		this.question = null;
		this.#resolve?.(value);
		this.#resolve = undefined;
	}
}

export const confirmation = new Confirmation();
export const askConfirm = (question: Question) => confirmation.ask(question);
