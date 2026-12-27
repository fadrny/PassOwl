/**
 * Podoba záznamu s heslem. Chybějící pole dostanou výchozí hodnotu, takže starší záznamy
 * fungují dál. Sdílený záznam pochází od jiného uživatele, proto se kontroluje i typ hodnot.
 */
export interface CustomField {
	label: string;
	value: string;
	hidden: boolean;
}

export interface OldPassword {
	password: string;
	/** Kdy ho nahradilo nové. */
	changedAt: string;
}

/** Stačí k zobrazení seznamu. */
export interface CredentialMeta {
	title: string;
	username: string;
	urls: string[];
	hasTotp: boolean;
	/** Příjemci sdílení dostanou i poznámku, vlastní pole a ověřovací kódy. */
	shareExtras: boolean;
}

/** Dešifruje se až po otevření záznamu. */
export interface CredentialSecret {
	password: string;
	notes: string;
	fields: CustomField[];
	/** Klíč ověřovacích kódů: Base32, nebo odkaz otpauth://. */
	totp: string;
	/** Od nejnovějšího. */
	history: OldPassword[];
}

export const MAX_HISTORY = 10;
export const MAX_FIELDS = 30;
export const MAX_URLS = 10;

type Raw = Record<string, unknown>;

const text = (value: unknown): string => (typeof value === 'string' ? value : '');
const object = (value: unknown): Raw =>
	typeof value === 'object' && value !== null ? (value as Raw) : {};
const list = (value: unknown): Raw[] => (Array.isArray(value) ? value.map(object) : []);

export function readMeta(raw: unknown): CredentialMeta {
	const data = object(raw);
	// Dřív měl záznam jedinou adresu v poli „url“
	const urls = Array.isArray(data.urls) ? data.urls : [data.url];
	return {
		title: text(data.title),
		username: text(data.username),
		urls: urls.map(text).filter(Boolean),
		hasTotp: data.hasTotp === true,
		shareExtras: data.shareExtras === true
	};
}

export function readSecret(raw: unknown): CredentialSecret {
	const data = object(raw);
	return {
		password: text(data.password),
		notes: text(data.notes),
		fields: list(data.fields).map((field) => ({
			label: text(field.label),
			value: text(field.value),
			hidden: field.hidden === true
		})),
		totp: text(data.totp),
		history: list(data.history).map((item) => ({
			password: text(item.password),
			changedAt: text(item.changedAt)
		}))
	};
}

/** Změněné heslo se přesune do historie, aby šlo vrátit. */
export function keepOldPassword(
	{ password, history }: CredentialSecret,
	newPassword: string,
	now: Date
): OldPassword[] {
	if (!password || password === newPassword) return history;
	return [{ password, changedAt: now.toISOString() }, ...history].slice(0, MAX_HISTORY);
}
