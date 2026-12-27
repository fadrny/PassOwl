import { describe, expect, it } from 'vitest';
import { createBackup, credentialsToCsv, openBackup, readBackup } from './backup.ts';
import { parseCsv, toCsv } from './csv.ts';
import { newKdfParams, derivePasswordKeys } from '#lib/crypto/kdf.ts';
import { sealJson } from '#lib/crypto/envelope.ts';
import { type PlainVault, parseImport, toPlainCredential } from './import.ts';

const TOTP = 'JBSWY3DPEHPK3PXP';

const VAULT: PlainVault = {
	credentials: [
		toPlainCredential({
			title: 'Banka, "hlavní"',
			username: 'jan',
			urls: ['https://banka.example/'],
			password: ' =1+1,"\nx ',
			notes: 'řádek 1\nřádek 2',
			totp: TOTP,
			categories: ['Práce']
		})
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

	it('keeps every part of a record', async () => {
		const full = toPlainCredential({
			title: 'Vše',
			urls: ['https://a.example/', 'https://b.example/'],
			password: 'x',
			fields: [{ label: 'PIN', value: '1234', hidden: true }],
			history: [{ password: 'staré', changedAt: '2026-01-01T00:00:00Z' }],
			favorite: true
		});
		const vault = { credentials: [full], notes: [], categories: [] };
		const file = readBackup(await createBackup(vault, 'heslo'))!;
		expect(await openBackup(file, 'heslo')).toEqual(vault);
	});

	it('opens a backup from the first version', async () => {
		const params = newKdfParams();
		const { wrapKey } = await derivePasswordKeys('heslo', params);
		const old = {
			credentials: [
				{ title: 'Git', username: 'jan', url: 'https://a.example/', password: 'x', categories: [] }
			],
			notes: [],
			categories: []
		};
		const data = await sealJson(wrapKey, old, ['backup']);
		const file = readBackup(
			JSON.stringify({ format: 'passowl-backup', version: 1, ...params, data })
		)!;
		expect((await openBackup(file, 'heslo')).credentials).toEqual([
			toPlainCredential({
				title: 'Git',
				username: 'jan',
				urls: ['https://a.example/'],
				password: 'x'
			})
		]);
	});

	it('writes to CSV what has no column of its own', () => {
		const csv = credentialsToCsv({
			credentials: [
				toPlainCredential({
					title: 'A',
					urls: ['https://a.example/', 'https://b.example/'],
					password: 'x',
					fields: [{ label: 'PIN', value: '1234', hidden: true }]
				})
			],
			notes: [],
			categories: []
		});
		expect(parseImport(csv).credentials[0].notes).toBe(
			'Další adresa: https://b.example/\nPIN: 1234'
		);
	});

	it('recognises other files', () => {
		expect(readBackup('{"items":[]}')).toBeNull();
		expect(readBackup('name,url')).toBeNull();
		expect(() => readBackup('{"format":"passowl-backup","version":3}')).toThrow('novější verze');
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
						favorite: true,
						fields: [{ name: 'PIN', value: '1234', type: 1 }],
						passwordHistory: [{ password: 'staré', lastUsedDate: '2026-01-01T00:00:00Z' }],
						login: {
							username: 'jan',
							password: 'x',
							totp: TOTP,
							uris: [{ uri: 'https://git.example' }, { uri: 'https://dva.example' }]
						}
					},
					{
						type: 1,
						name: 'App',
						login: { password: 'y', totp: 'steam://ABC', uris: [{ uri: 'androidapp://a.b' }] }
					},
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
				urls: ['https://git.example/', 'https://dva.example/'],
				password: 'x',
				notes: 'záložní kód',
				totp: TOTP,
				fields: [{ label: 'PIN', value: '1234', hidden: true }],
				history: [{ password: 'staré', changedAt: '2026-01-01T00:00:00Z' }],
				favorite: true,
				categories: ['Práce']
			},
			toPlainCredential({
				title: 'App',
				password: 'y',
				fields: [
					{ label: 'Adresa', value: 'androidapp://a.b', hidden: false },
					{ label: 'Klíč pro ověřovací kódy', value: 'steam://ABC', hidden: true }
				]
			})
		]);
		expect(result.notes).toEqual([
			{ title: 'Bez hesla', content: 'Uživatelské jméno: eva' },
			{ title: 'Poznámka', content: 'text' }
		]);
		expect(result.warnings).toHaveLength(2);
		expect(result.categories).toEqual([{ name: 'Práce', color: '' }]);
	});

	it('moves a text too long for a record into a note', () => {
		const long = 'a'.repeat(60_000);
		const result = parseImport(`name,url,username,password,note\nA,,jan,x,${long}`);
		expect(result.credentials[0].notes).toBe('');
		expect(result.notes).toEqual([{ title: 'A – poznámka', content: long }]);
	});

	it.each([
		[
			'1Password',
			`Title,Url,Username,Password,OTPAuth,Favorite,Archived,Tags,Notes\nGit,https://git.example,jan,x,${TOTP},true,false,,pozn`,
			{ favorite: true }
		],
		[
			'LastPass',
			`url,username,password,totp,extra,name,grouping,fav\nhttps://git.example,jan,x,${TOTP},pozn,Git,Práce,0`,
			{ categories: ['Práce'] }
		],
		[
			'KeePassXC',
			`"Group","Title","Username","Password","URL","Notes","TOTP"\n"Práce","Git","jan","x","https://git.example","pozn","${TOTP}"`,
			{ categories: ['Práce'] }
		],
		[
			'Bitwarden',
			`folder,favorite,type,name,notes,fields,reprompt,login_uri,login_username,login_password,login_totp\nPráce,1,login,Git,pozn,,0,"https://git.example,https://b.example/a,b",jan,x,${TOTP}`,
			{
				urls: ['https://git.example/', 'https://b.example/a,b'],
				favorite: true,
				categories: ['Práce']
			}
		]
	])('reads notes and codes from %s', (_, csv, extra) => {
		expect(parseImport(csv).credentials).toEqual([
			toPlainCredential({
				title: 'Git',
				username: 'jan',
				urls: ['https://git.example/'],
				password: 'x',
				notes: 'pozn',
				totp: TOTP,
				...extra
			})
		]);
	});

	it.each([
		['name,url,username,password\nGit,https://git.example,jan,x', 'Git'],
		['"url","username","password","httpRealm"\n"https://git.example","jan","x",""', 'git.example'],
		[
			'folder,favorite,type,name,notes,fields,reprompt,login_uri,login_username,login_password,login_totp\n,,login,Git,,,0,https://git.example,jan,x,',
			'Git'
		]
	])('reads CSV %#', (csv, title) => {
		expect(parseImport(csv).credentials).toEqual([
			toPlainCredential({ title, username: 'jan', urls: ['https://git.example/'], password: 'x' })
		]);
	});

	it('never turns an address into a script', () => {
		const result = parseImport('name,url,username,password\nX,javascript:alert(1),a,b');
		expect(result.credentials[0].urls).toEqual([]);
		expect(result.credentials[0].fields[0].value).toBe('javascript:alert(1)');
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
