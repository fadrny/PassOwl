/**
 * Sdílená kopie: nový klíč AES pro každou kopii, zašifrovaný pro příjemce a podepsaný
 * odesílatelem. Podpis zahrnuje obě identity i ID hesla, server tedy nemůže kopii podvrhnout,
 * přesměrovat na někoho jiného ani vydávat za jiné heslo.
 */
import { type Bytes, fromBase64, randomBytes, toBase64, utf8 } from './encoding.ts';
import { importKey, openJson, sealJson } from './envelope.ts';
import {
	type Identity,
	type PublicKeys,
	fingerprint,
	importEncryptionKey,
	importVerifyKey
} from './identity.ts';

const SIGNATURE = { name: 'ECDSA', hash: 'SHA-256' };

export type Person = PublicKeys & { username: string };

export interface SealedShare {
	encrypted_key: string;
	data: string;
	signature: string;
}

async function signedMessage(
	credentialId: string,
	sender: Person,
	recipient: Person,
	share: Omit<SealedShare, 'signature'>
): Promise<Bytes> {
	return utf8(
		JSON.stringify([
			'passowl/v2/share',
			credentialId,
			await fingerprint(sender.username, sender),
			await fingerprint(recipient.username, recipient),
			share.encrypted_key,
			share.data
		])
	);
}

export async function sealShare(
	value: unknown,
	credentialId: string,
	sender: Identity & Person,
	recipient: Person
): Promise<SealedShare> {
	const rawKey = randomBytes(32);
	const data = await sealJson(await importKey(rawKey), value, ['share', credentialId]);
	const encryptedKey = await crypto.subtle.encrypt(
		{ name: 'RSA-OAEP' },
		await importEncryptionKey(recipient.encryption_public_key),
		rawKey
	);
	const share = { encrypted_key: toBase64(encryptedKey), data };
	const signature = await crypto.subtle.sign(
		SIGNATURE,
		sender.signingKey,
		await signedMessage(credentialId, sender, recipient, share)
	);
	return { ...share, signature: toBase64(signature) };
}

export async function openShare<T>(
	share: SealedShare,
	credentialId: string,
	sender: Person,
	recipient: Identity & Person
): Promise<T> {
	const valid = await crypto.subtle.verify(
		SIGNATURE,
		await importVerifyKey(sender.signing_public_key),
		fromBase64(share.signature),
		await signedMessage(credentialId, sender, recipient, share)
	);
	if (!valid) throw new Error('Neplatný podpis odesílatele');

	const rawKey = await crypto.subtle.decrypt(
		{ name: 'RSA-OAEP' },
		recipient.decryptionKey,
		fromBase64(share.encrypted_key)
	);
	const key = await importKey(new Uint8Array(rawKey));
	return openJson<T>(key, share.data, ['share', credentialId]);
}
