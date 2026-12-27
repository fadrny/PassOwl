type Tone = 'neutral' | 'ok' | 'warning' | 'danger';

const ACTIONS: Record<string, [label: string, tone: Tone]> = {
	USER_REGISTERED: ['Registrace', 'ok'],
	LOGIN_SUCCESS: ['Přihlášení', 'neutral'],
	LOGIN_FAILED: ['Neúspěšné přihlášení', 'warning'],
	SESSIONS_REVOKED: ['Odhlášení všech zařízení', 'warning'],
	PASSWORD_CHANGED: ['Změna hlavního hesla', 'warning'],
	PASSWORD_CONFIRMATION_FAILED: ['Špatné heslo při potvrzení', 'warning'],
	SECOND_STEP_REQUIRED: ['Správné heslo, čeká na kód', 'neutral'],
	SECOND_STEP_FAILED: ['Špatný ověřovací kód', 'warning'],
	TWO_FACTOR_ENABLED: ['Zapnutí druhého kroku', 'ok'],
	TWO_FACTOR_DISABLED: ['Vypnutí druhého kroku', 'warning'],
	DEVICE_REMOVED: ['Odebrání zařízení', 'neutral'],
	PASSKEY_ADDED: ['Nový přístupový klíč', 'ok'],
	PASSKEY_REMOVED: ['Odebrání přístupového klíče', 'warning'],
	RECOVERY_CODE_CREATED: ['Nový záchranný kód', 'ok'],
	RECOVERY_FAILED: ['Neplatný záchranný kód', 'warning'],
	RECOVERY_STARTED: ['Zahájení obnovy záchranným kódem', 'warning'],
	RECOVERY_COMPLETED: ['Obnova záchranným kódem', 'danger'],
	RECOVERY_CODE_USED: ['Přihlášení záchranným kódem', 'danger'],
	ACCOUNT_DELETED: ['Smazání účtu', 'danger'],
	AVATAR_UPDATED: ['Změna obrázku', 'neutral'],
	CREDENTIAL_CREATED: ['Přidání hesla', 'neutral'],
	CREDENTIALS_IMPORTED: ['Import hesel', 'neutral'],
	CREDENTIAL_UPDATED: ['Úprava hesla', 'neutral'],
	CREDENTIAL_TRASHED: ['Heslo do koše', 'neutral'],
	CREDENTIAL_RESTORED: ['Obnovení hesla', 'neutral'],
	CREDENTIAL_DELETED: ['Trvalé smazání hesla', 'neutral'],
	NOTE_CREATED: ['Přidání poznámky', 'neutral'],
	NOTE_UPDATED: ['Úprava poznámky', 'neutral'],
	NOTE_TRASHED: ['Poznámka do koše', 'neutral'],
	NOTE_RESTORED: ['Obnovení poznámky', 'neutral'],
	NOTE_DELETED: ['Trvalé smazání poznámky', 'neutral'],
	TRASH_EMPTIED: ['Vysypání koše', 'neutral'],
	CATEGORY_CREATED: ['Přidání kategorie', 'neutral'],
	CATEGORY_UPDATED: ['Úprava kategorie', 'neutral'],
	CATEGORY_DELETED: ['Smazání kategorie', 'neutral'],
	CREDENTIAL_SHARED: ['Sdílení hesla', 'neutral'],
	SHARE_REMOVED: ['Zrušení sdílení', 'neutral'],
	ADMIN_GRANTED: ['Přidělení správce', 'danger'],
	ADMIN_REVOKED: ['Odebrání správce', 'danger'],
	ADMIN_VIEW_USERS: ['Správce zobrazil uživatele', 'neutral'],
	ADMIN_VIEW_AUDIT_LOGS: ['Správce zobrazil záznam událostí', 'neutral']
};

/** Neznámá akce se ukáže pod názvem ze serveru, aby se nikdy neztratila. */
export function describeAction(action: string): { label: string; tone: Tone } {
	const [label, tone] = ACTIONS[action] ?? [action, 'neutral'];
	return { label, tone };
}

export const TONE_CLASSES: Record<Tone, string> = {
	neutral: 'bg-sunken text-ink',
	ok: 'bg-ok-soft text-ok-ink',
	warning: 'bg-warn-soft text-warn-ink',
	danger: 'bg-danger-soft text-danger-ink'
};
