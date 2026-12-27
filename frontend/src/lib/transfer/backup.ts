import { openJson, sealJson } from '#lib/crypto/envelope.ts';
import { type KdfParams, derivePasswordKeys, newKdfParams } from '#lib/crypto/kdf.ts';
import { AppError } from '#lib/utils/errors.ts';
import { toCsv } from './csv.ts';
import { type PlainVault, toPlainCredential } from './import.ts';

const FORMAT = 'passowl-backup';
/** Verze 1 měla u hesla jen název, jméno, jednu adresu a kategorie. */
const VERSION = 2;
const CONTEXT = ['backup'] as const;

interface BackupFile extends KdfParams {
	format: typeof FORMAT;
	version: number;
	data: string;
}

/** Záloha má vlastní heslo, takže jde otevřít i bez účtu a serveru. */
export async function createBackup(vault: PlainVault, password: string): Promise<string> {
	const params = newKdfParams();
	const { wrapKey } = await derivePasswordKeys(password, params);
	const data = await sealJson(wrapKey, vault, CONTEXT);
	const file: BackupFile = { format: FORMAT, version: VERSION, ...params, data };
	return JSON.stringify(file, null, 2);
}

/** Vrátí null, když soubor není záloha PassOwl. */
export function readBackup(text: string): BackupFile | null {
	try {
		const file = JSON.parse(text);
		if (file?.format !== FORMAT) return null;
		if (file.version !== 1 && file.version !== VERSION)
			throw new AppError('Záloha pochází z novější verze aplikace PassOwl');
		return file;
	} catch (error) {
		if (error instanceof AppError) throw error;
		return null;
	}
}

export async function openBackup(file: BackupFile, password: string): Promise<PlainVault> {
	const { wrapKey } = await derivePasswordKeys(password, file);
	try {
		const vault = await openJson<PlainVault>(wrapKey, file.data, CONTEXT);
		return {
			...vault,
			credentials: vault.credentials.map((item) => toPlainCredential({ ...item }))
		};
	} catch {
		throw new AppError('Nesprávné heslo zálohy, nebo poškozený soubor');
	}
}

/** Sloupce jako v prohlížečích. Co v nich nemá místo, se připíše do poznámky. */
export const credentialsToCsv = ({ credentials }: PlainVault): string =>
	toCsv(
		['name', 'url', 'username', 'password', 'note', 'totp', 'category'],
		credentials.map((item) => {
			const [url = '', ...otherUrls] = item.urls;
			const note = [
				item.notes,
				...otherUrls.map((other) => `Další adresa: ${other}`),
				...item.fields.map(({ label, value }) => (label ? `${label}: ${value}` : value))
			];
			return [
				item.title,
				url,
				item.username,
				item.password,
				note.filter(Boolean).join('\n'),
				item.totp,
				item.categories[0] ?? ''
			];
		})
	);
