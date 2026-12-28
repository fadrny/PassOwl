export type Theme = 'system' | 'light' | 'dark';
export type Motion = 'system' | 'on' | 'off';
export const LOCK_OPTIONS = [5, 15, 30, 60] as const;
export type LockMinutes = (typeof LOCK_OPTIONS)[number];

const THEME_KEY = 'passowl:theme';
const LOCK_KEY = 'passowl:lock-minutes';
const MOTION_KEY = 'passowl:motion';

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
	motion = $state<Motion>('system');
	/** Jestli se teď obrazy hýbou. Podle zařízení, dokud si člověk nevybere sám. */
	moving = $state(true);

	constructor() {
		const theme = read(THEME_KEY);
		if (theme === 'light' || theme === 'dark') this.theme = theme;
		this.lockMinutes = LOCK_OPTIONS.find((value) => String(value) === read(LOCK_KEY)) ?? 15;
		const motion = read(MOTION_KEY);
		if (motion === 'on' || motion === 'off') this.motion = motion;
		if (typeof matchMedia === 'undefined') return;
		this.#readMoving();
		matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', this.#readMoving);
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

	setMotion(motion: Motion) {
		this.motion = motion;
		write(MOTION_KEY, motion === 'system' ? null : motion);
		window.dispatchEvent(new Event('passowl:motion'));
		this.#readMoving();
	}

	/** Rozhoduje static/theme.js, který běží dřív a řídí podle toho i animace v CSS. */
	#readMoving = () => {
		this.moving = document.documentElement.dataset.motion !== 'still';
	};
}

export const preferences = new Preferences();
