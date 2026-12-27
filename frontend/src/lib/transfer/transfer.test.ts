import { describe, expect, it } from 'vitest';
import { createBackup, credentialsToCsv, openBackup, readBackup } from './backup.ts';
import { parseCsv, toCsv } from './csv.ts';
import { type PlainVault, parseImport } from './import.ts';

const VAULT: PlainVault = {
	credentials: [
		{
			title: 'Banka, "hlavní"',
			username: 'jan',
			url: 'https://banka.example/',
			password: ' =1+1,"\nx ',
			categories: ['Práce']
		}
	],
	notes: [{ title: 'Wi-Fi', content: 'řádek 1\nřádek 2' }],
	categories: [{ name: 'Práce', color: '#3B82F6' }]
};

describe('csv', () => {
	it('keeps every character of awkward values', () => {
		const rows = [
			['a,b', 'c"d'],
			['e\r\nf', ' g '],
			['', 'žluťoučký 🦉']
		];
		const parsed = parseCsv('\uFEFF' + toCsv(['One', 'two'], rows));
		expect(parsed.map((row) => [row.one, row.two])).toEqual(rows);
	});

	it('ignores blank lines and fills missing cells', () => {
		expect(parseCsv('a,b\n1\n\n2,3')).toEqual([
			{ a: '1', b: '' },
			{ a: '2', b: '3' }
		]);
	});

	it('imports its own export unchanged', () => {
		expect(parseImport(credentialsToCsv(VAULT)).credentials).toEqual(VAULT.credentials);
	});
});

describe('backup', () => {
	it('opens only with its password and shows nothing without it', async () => {
		const text = await createBackup(VAULT, 'heslo zálohy');
		expect(text).not.toContain('Banka');
		const file = readBackup(text)!;
		expect(await openBackup(file, 'heslo zálohy')).toEqual(VAULT);
		await expect(openBackup(file, 'jiné')).rejects.toThrow('Nesprávné heslo zálohy');
	});

	it('recognises other files', () => {
		expect(readBackup('{"items":[]}')).toBeNull();
		expect(readBackup('name,url')).toBeNull();
		expect(() => readBackup('{"format":"passowl-backup","version":2}')).toThrow('novější verze');
	});
});

describe('import', () => {
	it('reads Bitwarden JSON without losing anything silently', () => {
		const result = parseImport(
			JSON.stringify({
				encrypted: false,
				folders: [{ id: 'f1', name: 'Práce' }],
				items: [
					{
						type: 1,
						name: 'Git',
						folderId: 'f1',
						notes: 'záložní kód',
						fields: [{ name: 'PIN', value: '1234' }],
						login: {
							username: 'jan',
							password: 'x',
							totp: 'ABC',
							uris: [{ uri: 'https://git.example' }, { uri: 'https://dva.example' }]
						}
					},
					{ type: 1, name: 'App', login: { password: 'y', uris: [{ uri: 'androidapp://a.b' }] } },
					{ type: 1, name: 'Bez hesla', login: { username: 'eva' } },
					{ type: 2, name: 'Poznámka', notes: 'text' },
					{ type: 3, name: 'Karta' }
				]
			})
		);
		expect(result.credentials).toEqual([
			{
				title: 'Git',
				username: 'jan',
				url: 'https://git.example/',
				password: 'x',
				categories: ['Práce']
			},
			{ title: 'App', username: '', url: '', password: 'y', categories: [] }
		]);
		const notes = result.notes.map((note) => `${note.title}: ${note.content}`).join('\n');
		for (const kept of [
			'záložní kód',
			'PIN: 1234',
			'ABC',
			'dva.example',
			'androidapp',
			'eva',
			'text'
		])
			expect(notes).toContain(kept);
		expect(result.warnings).toHaveLength(3);
		expect(result.categories).toEqual([{ name: 'Práce', color: '' }]);
	});

	it.each([
		['name,url,username,password,note\nGit,https://git.example,jan,x,pozn', 'Git'],
		['"url","username","password","httpRealm"\n"https://git.example","jan","x",""', 'git.example'],
		[
			'folder,favorite,type,name,notes,fields,reprompt,login_uri,login_username,login_password,login_totp\n,,login,Git,,,0,https://git.example,jan,x,',
			'Git'
		]
	])('reads CSV %#', (csv, title) => {
		expect(parseImport(csv).credentials).toEqual([
			{ title, username: 'jan', url: 'https://git.example/', password: 'x', categories: [] }
		]);
	});

	it('never turns an address into a script', () => {
		const result = parseImport('name,url,username,password\nX,javascript:alert(1),a,b');
		expect(result.credentials[0].url).toBe('');
	});

	it.each([
		['{"encrypted":true}', 'nešifrovaný'],
		['{"a":1}', 'Neznámý formát'],
		['{', 'poškozený'],
		['a,b\n1,2', 'Neznámý formát'],
		['', 'Neznámý formát'],
		['name,url,username,password\n', 'Neznámý formát']
	])('explains why %j cannot be read', (text, message) => {
		expect(() => parseImport(text)).toThrow(message);
	});
});
