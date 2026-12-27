export type Theme = 'system' | 'light' | 'dark';
export const LOCK_OPTIONS = [5, 15, 30, 60] as const;
export type LockMinutes = (typeof LOCK_OPTIONS)[number];

const THEME_KEY = 'passowl:theme';
const LOCK_KEY = 'passowl:lock-minutes';

function read(key: string): string | null {
	try {
		return typeof localStorage === 'undefined' ? null : localStorage.getItem(key);
	} catch {
		return null;
	}
}

function write(key: string, value: string | null) {
	try {
		if (value === null) localStorage.removeItem(key);
		else localStorage.setItem(key, value);
	} catch {
		// Zablokované úložiště: nastavení platí do zavření stránky
	}
}

/** Nastavení tohoto zařízení. Neobsahuje nic soukromého, proto může být v prohlížeči. */
class Preferences {
	theme = $state<Theme>('system');
	lockMinutes = $state<LockMinutes>(15);

	constructor() {
		const theme = read(THEME_KEY);
		if (theme === 'light' || theme === 'dark') this.theme = theme;
		this.lockMinutes = LOCK_OPTIONS.find((value) => String(value) === read(LOCK_KEY)) ?? 15;
	}

	setTheme(theme: Theme) {
		this.theme = theme;
		write(THEME_KEY, theme === 'system' ? null : theme);
		// Barvy přepíná static/theme.js, který běží ještě před aplikací
		window.dispatchEvent(new Event('passowl:theme'));
	}

	setLockMinutes(minutes: LockMinutes) {
		this.lockMinutes = minutes;
		write(LOCK_KEY, String(minutes));
	}
}

export const preferences = new Preferences();
