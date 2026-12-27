/**
 * Přístupové klíče (WebAuthn). Podpis dokazuje serveru, kdo se přihlašuje. Rozšíření PRF navíc dá
 * prohlížeči tajemství, které umí vytvořit jen tento klíč, a tím se otevře klíč trezoru.
 *
 * Odpověď pro server se skládá po jednotlivých polích. Převod celé odpovědi najednou by k ní
 * přibalil i výsledky rozšíření, tedy právě to tajemství.
 */
import { AppError } from './utils/errors.ts';
import { type Bytes, fromBase64, toBase64, utf8 } from './crypto/encoding.ts';
import { splitKey } from './crypto/kdf.ts';

// Stejný pro všechny a navždy. Prohlížeč ho dostane dřív, než je známo, kdo se přihlašuje.
const PRF_INPUT = utf8('passowl/v2/passkey-prf-eval-salt');

export const toBase64Url = (data: ArrayBuffer | Bytes): string =>
	toBase64(data).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');

export const fromBase64Url = (text: string): Bytes =>
	fromBase64(text.replaceAll('-', '+').replaceAll('_', '/'));

export interface PasskeyAnswer {
	id: string;
	/** Jediné, co se posílá na server. */
	credential: Record<string, unknown>;
	/** Klíč z PRF, zůstává v prohlížeči. Null, když ho zařízení vytvořit neumí. */
	wrapKey: CryptoKey | null;
}

interface Descriptor {
	id: string;
	type: 'public-key';
	transports?: AuthenticatorTransport[];
}

interface CreateOptions extends Omit<
	PublicKeyCredentialCreationOptions,
	'challenge' | 'user' | 'excludeCredentials' | 'extensions'
> {
	challenge: string;
	user: { id: string; name: string; displayName: string };
	excludeCredentials?: Descriptor[];
}

interface GetOptions {
	challenge: string;
	rpId?: string;
	timeout?: number;
	allowCredentials?: Descriptor[];
}

export const passkeysSupported = (): boolean =>
	typeof window !== 'undefined' && 'PublicKeyCredential' in window;

const descriptors = (list: Descriptor[] = []) =>
	list.map((item) => ({ ...item, id: fromBase64Url(item.id) }));

const withPrf = { prf: { eval: { first: PRF_INPUT } } };

/** Uživatel okno zavřel, vypršel čas, nebo prohlížeč chce nové kliknutí. */
export class PasskeyCancelled extends AppError {
	constructor() {
		super('Ověření neproběhlo. Zkuste to znovu.');
	}
}

async function ask(request: Promise<Credential | null>): Promise<PublicKeyCredential> {
	let credential: Credential | null;
	try {
		credential = await request;
	} catch (error) {
		const name = error instanceof DOMException ? error.name : '';
		if (name === 'NotAllowedError' || name === 'AbortError') throw new PasskeyCancelled();
		if (name === 'InvalidStateError') {
			throw new AppError('Toto zařízení už přístupový klíč k vašemu účtu má');
		}
		throw new AppError('Prohlížeč nebo zařízení přístupové klíče nepodporuje');
	}
	if (!credential) throw new PasskeyCancelled();
	return credential as PublicKeyCredential;
}

/** Vytvoří klíč v zařízení. Jestli umí otevřít trezor, ukáže až použití přes `usePasskey`. */
export async function createPasskey(
	options: CreateOptions
): Promise<Omit<PasskeyAnswer, 'wrapKey'>> {
	const created = await ask(
		navigator.credentials.create({
			publicKey: {
				...options,
				challenge: fromBase64Url(options.challenge),
				user: { ...options.user, id: fromBase64Url(options.user.id) },
				excludeCredentials: descriptors(options.excludeCredentials),
				extensions: withPrf
			}
		})
	);
	const response = created.response as AuthenticatorAttestationResponse;
	return {
		id: created.id,
		credential: {
			id: created.id,
			rawId: toBase64Url(created.rawId),
			type: created.type,
			response: {
				clientDataJSON: toBase64Url(response.clientDataJSON),
				attestationObject: toBase64Url(response.attestationObject)
			}
		}
	};
}

export async function usePasskey(options: GetOptions): Promise<PasskeyAnswer> {
	const used = await ask(
		navigator.credentials.get({
			publicKey: {
				challenge: fromBase64Url(options.challenge),
				rpId: options.rpId,
				timeout: options.timeout,
				allowCredentials: descriptors(options.allowCredentials),
				userVerification: 'required',
				extensions: withPrf
			}
		})
	);
	const response = used.response as AuthenticatorAssertionResponse;
	const secret = used.getClientExtensionResults().prf?.results?.first;
	return {
		id: used.id,
		credential: {
			id: used.id,
			rawId: toBase64Url(used.rawId),
			type: used.type,
			response: {
				clientDataJSON: toBase64Url(response.clientDataJSON),
				authenticatorData: toBase64Url(response.authenticatorData),
				signature: toBase64Url(response.signature),
				userHandle: response.userHandle && toBase64Url(response.userHandle)
			}
		},
		wrapKey: secret
			? (await splitKey(new Uint8Array(secret as ArrayBuffer), 'passkey-')).wrapKey
			: null
	};
}
