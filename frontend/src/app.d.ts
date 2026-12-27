declare global {
	namespace App {
		interface PageState {
			/** Otevřený záznam v seznamu. Díky historii ho zavře i tlačítko Zpět. */
			open?: string;
		}
	}
}

export {};
