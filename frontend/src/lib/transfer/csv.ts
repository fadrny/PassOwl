/** CSV podle RFC 4180: uvozovky, zdvojené uvozovky i konce řádků uvnitř hodnot. */
export function parseCsv(text: string): Record<string, string>[] {
	const rows: string[][] = [[]];
	let value = '';
	let quoted = false;
	const source = text.replace(/^\uFEFF/, '');

	for (let i = 0; i < source.length; i++) {
		const char = source[i];
		if (quoted) {
			if (char !== '"') value += char;
			else if (source[i + 1] === '"') value += source[i++];
			else quoted = false;
		} else if (char === '"' && value === '') {
			quoted = true;
		} else if (char === ',' || char === '\n') {
			rows.at(-1)!.push(char === '\n' ? value.replace(/\r$/, '') : value);
			value = '';
			if (char === '\n') rows.push([]);
		} else {
			value += char;
		}
	}
	rows.at(-1)!.push(value.replace(/\r$/, ''));

	const [header, ...body] = rows;
	const names = header.map((name) => name.trim().toLowerCase());
	return body
		.filter((row) => row.some((cell) => cell !== ''))
		.map((row) => Object.fromEntries(names.map((name, index) => [name, row[index] ?? ''])));
}

export function toCsv(header: string[], rows: string[][]): string {
	const cell = (value: string) =>
		/[",\r\n]|^\s|\s$/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
	return [header, ...rows].map((row) => row.map(cell).join(',') + '\r\n').join('');
}
