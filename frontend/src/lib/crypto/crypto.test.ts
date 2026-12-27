import { createCipheriv, createHash, hkdfSync, pbkdf2Sync } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { fromBase64, randomBytes, toBase64, utf8 } from './encoding.ts';
import { importKey, open, openJson, seal, sealJson } from './envelope.ts';
import { type StoredIdentity, fingerprint, generateIdentity, importIdentity } from './identity.ts';
import { KDF_ITERATIONS, derivePasswordKeys, newKdfParams } from './kdf.ts';
import { openShare, sealShare } from './sharing.ts';

const SALT = toBase64(new Uint8Array(16).fill(7));
const PARAMS = { kdf_salt: SALT, kdf_iterations: KDF_ITERATIONS };
const PASSWORD = 'správné koně baterie';

describe('password keys', () => {
	it('match an independent implementation', async () => {
		const master = pbkdf2Sync(PASSWORD, fromBase64(SALT), KDF_ITERATIONS, 32, 'sha256');
		const hkdf = (label: string) =>
			Buffer.from(hkdfSync('sha256', master, '', `passowl/v2/${label}`, 32));
		const { authKey, wrapKey } = await derivePasswordKeys(PASSWORD, PARAMS);
		expect(authKey).toBe(hkdf('auth').toString('base64'));

		// An envelope made by Node with the expected wrap key opens with the derived one
		const iv = Buffer.alloc(12, 1);
		const cipher = createCipheriv('aes-256-gcm', hkdf('wrap'), iv);
		cipher.setAAD(Buffer.from('["passowl","v2","vault-key","alice"]'));
		const body = Buffer.concat([cipher.update('klíč'), cipher.final(), cipher.getAuthTag()]);
		const envelope = `v2.${iv.toString('base64')}.${body.toString('base64')}`;
		expect(await open(wrapKey, envelope, ['vault-key', 'alice'])).toEqual(utf8('klíč'));
	});

	it('keep the auth key useless for opening the vault', async () => {
		const { authKey, wrapKey } = await derivePasswordKeys(PASSWORD, PARAMS);
		const envelope = await seal(wrapKey, randomBytes(32), ['vault-key', 'alice']);
		const stolen = await importKey(fromBase64(authKey));
		await expect(open(stolen, envelope, ['vault-key', 'alice'])).rejects.toThrow();
		expect(wrapKey.extractable).toBe(false);
	});

	it('do not depend on how the keyboard writes accents', async () => {
		const keys = await Promise.all(
			['NFC', 'NFD'].map((form) => derivePasswordKeys(PASSWORD.normalize(form), PARAMS))
		);
		expect(keys[0].authKey).toBe(keys[1].authKey);
	});

	it.each([
		{ kdf_iterations: 599_999 },
		{ kdf_iterations: 1 },
		{ kdf_iterations: 1e9 },
		{ kdf_iterations: Number.NaN },
		{ kdf_salt: '' },
		{ kdf_salt: toBase64(new Uint8Array(8)) }
	])('refuse weakened parameters %j', async (change) => {
		await expect(derivePasswordKeys(PASSWORD, { ...PARAMS, ...change })).rejects.toThrow();
	});

	it('use a new salt every time', () => {
		expect(newKdfParams().kdf_salt).not.toBe(newKdfParams().kdf_salt);
	});
});

describe('envelope', () => {
	let key: CryptoKey;
	beforeAll(async () => {
		key = await importKey(randomBytes(32));
	});

	it('never repeats an IV', async () => {
		const envelopes = await Promise.all(
			Array.from({ length: 500 }, () => sealJson(key, { a: 1 }, ['note', '1']))
		);
		expect(new Set(envelopes.map((envelope) => envelope.split('.')[1])).size).toBe(500);
	});

	it('round-trips a 1 MB note', async () => {
		const note = { title: 'Dlouhá', content: 'ž'.repeat(512 * 1024) };
		const envelope = await sealJson(key, note, ['note', '1']);
		expect(await openJson(key, envelope, ['note', '1'])).toEqual(note);
	});

	it('hides the exact length', async () => {
		const lengths = await Promise.all(
			['', 'short', 'a much longer password 123'].map(
				async (password) => (await sealJson(key, { password }, ['credential', '1'])).length
			)
		);
		expect(new Set(lengths).size).toBe(1);
	});

	it('rejects data moved to another item, field or key', async () => {
		const envelope = await sealJson(key, 'x', ['credential', '1', 'secret']);
		await expect(openJson(key, envelope, ['credential', '2', 'secret'])).rejects.toThrow();
		await expect(openJson(key, envelope, ['credential', '1', 'meta'])).rejects.toThrow();
		await expect(openJson(key, envelope, ['credential', '1secret'])).rejects.toThrow();
		const other = await importKey(randomBytes(32));
		await expect(openJson(other, envelope, ['credential', '1', 'secret'])).rejects.toThrow();
	});

	it('rejects any changed byte and other versions', async () => {
		const envelope = await sealJson(key, 'x', ['note', '1']);
		const [, iv, data] = envelope.split('.');
		const bytes = fromBase64(data);
		for (const index of [0, bytes.length - 1]) {
			const changed = bytes.slice();
			changed[index] ^= 1;
			await expect(open(key, `v2.${iv}.${toBase64(changed)}`, ['note', '1'])).rejects.toThrow();
		}
		for (const bad of [`v1.${iv}.${data}`, `${envelope}.x`, data, '']) {
			await expect(open(key, bad, ['note', '1'])).rejects.toThrow('Neznámý formát');
		}
	});
});

describe('sharing', () => {
	const ID = '6f1c1c1e-0000-4000-8000-000000000001';
	const VALUE = { title: 'Mail', password: 'tajné' };
	let stored: StoredIdentity[];
	let alice: Awaited<ReturnType<typeof person>>;
	let bob: typeof alice;
	let mallory: typeof alice;

	const person = async (username: string, identity: StoredIdentity) => ({
		username,
		...(await importIdentity(identity))
	});

	beforeAll(async () => {
		stored = await Promise.all([generateIdentity(), generateIdentity(), generateIdentity()]);
		[alice, bob, mallory] = await Promise.all(
			['alice', 'bob', 'mallory'].map((name, i) => person(name, stored[i]))
		);
	}, 30_000);

	it('reaches the recipient', async () => {
		const share = await sealShare(VALUE, ID, alice, bob);
		expect(await openShare(share, ID, alice, bob)).toEqual(VALUE);
		expect(fromBase64(share.encrypted_key)).toHaveLength(384);
		expect(fromBase64(share.signature)).toHaveLength(64);
		await expect(openShare(share, ID, alice, mallory)).rejects.toThrow();
	});

	it('cannot be forged, redirected or relabelled by the server', async () => {
		const share = await sealShare(VALUE, ID, alice, bob);
		const forged = await sealShare({ title: 'Mail', password: 'evil' }, ID, mallory, bob);
		await expect(openShare(forged, ID, alice, bob)).rejects.toThrow('Neplatný podpis');
		await expect(openShare(share, ID.replace('1', '2'), alice, bob)).rejects.toThrow('podpis');
		await expect(openShare({ ...share, data: forged.data }, ID, alice, bob)).rejects.toThrow(
			'podpis'
		);
		await expect(openShare(share, ID, { ...alice, username: 'boss' }, bob)).rejects.toThrow(
			'podpis'
		);
	});

	it('fingerprints depend on the name and both keys', async () => {
		const code = await fingerprint('alice', alice);
		expect(code).toMatch(/^(\d{5} ){11}\d{5}$/);
		const others = [
			fingerprint('bob', alice),
			fingerprint('alice', { ...alice, signing_public_key: bob.signing_public_key }),
			fingerprint('alice', { ...alice, encryption_public_key: bob.encryption_public_key })
		];
		expect(await Promise.all(others)).not.toContain(code);

		const message = JSON.stringify([
			'passowl/v2/fingerprint',
			'alice',
			alice.encryption_public_key,
			alice.signing_public_key
		]);
		const first = createHash('sha512').update(message).digest().readUIntBE(0, 5) % 100_000;
		expect(code.slice(0, 5)).toBe(String(first).padStart(5, '0'));
	});
});
