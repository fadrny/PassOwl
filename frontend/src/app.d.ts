declare global {
	namespace App {
		interface Locals {
			/** Obraz, který uvidí návštěvník hned po otevření stránky. */
			picture?: string;
		}
		interface PageData {
			picture?: string;
			turn?: number;
		}
		interface PageState {
			/** Otevřený záznam v seznamu. Díky historii ho zavře i tlačítko Zpět. */
			open?: string;
		}
	}
}

export {};
