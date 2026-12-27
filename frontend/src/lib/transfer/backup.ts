import { openJson, sealJson } from '#lib/crypto/envelope.ts';
import { type KdfParams, derivePasswordKeys, newKdfParams } from '#lib/crypto/kdf.ts';
import { AppError } from '#lib/utils/errors.ts';
import { toCsv } from './csv.ts';
import type { PlainVault } from './import.ts';

const FORMAT = 'passowl-backup';
const CONTEXT = ['backup'] as const;

interface BackupFile extends KdfParams {
	format: typeof FORMAT;
	version: 1;
	data: string;
}

/** Záloha má vlastní heslo, takže jde otevřít i bez účtu a serveru. */
export async function createBackup(vault: PlainVault, password: string): Promise<string> {
	const params = newKdfParams();
	const { wrapKey } = await derivePasswordKeys(password, params);
	const data = await sealJson(wrapKey, vault, CONTEXT);
	const file: BackupFile = { format: FORMAT, version: 1, ...params, data };
	return JSON.stringify(file, null, 2);
}

/** Vrátí null, když soubor není záloha PassOwl. */
export function readBackup(text: string): BackupFile | null {
	try {
		const file = JSON.parse(text);
		if (file?.format !== FORMAT) return null;
		if (file.version !== 1) throw new AppError('Záloha pochází z novější verze aplikace PassOwl');
		return file;
	} catch (error) {
		if (error instanceof AppError) throw error;
		return null;
	}
}

export async function openBackup(file: BackupFile, password: string): Promise<PlainVault> {
	const { wrapKey } = await derivePasswordKeys(password, file);
	try {
		return await openJson<PlainVault>(wrapKey, file.data, CONTEXT);
	} catch {
		throw new AppError('Nesprávné heslo zálohy, nebo poškozený soubor');
	}
}

export const credentialsToCsv = ({ credentials }: PlainVault): string =>
	toCsv(
		['name', 'url', 'username', 'password', 'category'],
		credentials.map((item) => [
			item.title,
			item.url,
			item.username,
			item.password,
			item.categories[0] ?? ''
		])
	);
