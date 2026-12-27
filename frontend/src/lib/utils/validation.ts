import type { LoginCredentials, RegisterCredentials } from '#lib/types/auth.ts';

export interface ValidationResult {
	isValid: boolean;
	errors: string[];
}

/**
 * Validace přihlašovacích údajů
 */
export function validateLoginCredentials(credentials: LoginCredentials): ValidationResult {
	const errors: string[] = [];

	if (!credentials.username.trim()) {
		errors.push('Zadejte uživatelské jméno');
	}

	if (!credentials.password) {
		errors.push('Zadejte heslo');
	}

	return {
		isValid: errors.length === 0,
		errors
	};
}

/**
 * Validace registračních údajů
 */
export function validateRegisterCredentials(credentials: RegisterCredentials): ValidationResult {
	const errors: string[] = [];

	if (!credentials.username.trim()) {
		errors.push('Zadejte uživatelské jméno');
	}

	if (!/^[a-z0-9._-]{3,32}$/.test(credentials.username.trim())) {
		errors.push(
			'Uživatelské jméno musí mít 3 až 32 znaků: malá písmena bez diakritiky, číslice, tečka, pomlčka nebo podtržítko'
		);
	}

	if (!credentials.password) {
		errors.push('Zadejte heslo');
	}

	if (credentials.password.length < 8) {
		errors.push('Heslo musí mít alespoň 8 znaků');
	}

	if (credentials.password !== credentials.passwordConfirm) {
		errors.push('Hesla se neshodují');
	}

	return {
		isValid: errors.length === 0,
		errors
	};
}
