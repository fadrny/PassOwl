/** Srozumitelný název zařízení do seznamu, například „Edge, Windows“. */
export function deviceName(userAgent: string): string {
	const find = (names: [RegExp, string][], fallback: string) =>
		names.find(([pattern]) => pattern.test(userAgent))?.[1] ?? fallback;
	// Edge a Opera se vydávají i za Chrome, Chrome i za Safari, proto záleží na pořadí
	const browser = find(
		[
			[/\bEdgA?\//, 'Edge'],
			[/\bOPR\//, 'Opera'],
			[/\b(Firefox|FxiOS)\//, 'Firefox'],
			[/\b(Chrome|CriOS)\//, 'Chrome'],
			[/\bSafari\//, 'Safari']
		],
		'Prohlížeč'
	);
	const system = find(
		[
			[/Android/, 'Android'],
			[/iPhone/, 'iPhone'],
			[/iPad/, 'iPad'],
			[/Windows/, 'Windows'],
			[/Mac OS X/, 'Mac'],
			[/CrOS/, 'ChromeOS'],
			[/Linux/, 'Linux']
		],
		'neznámý systém'
	);
	return `${browser}, ${system}`;
}
