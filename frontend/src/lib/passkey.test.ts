import { afterEach, describe, expect, it, vi } from 'vitest';
import { randomBytes } from './crypto/encoding.ts';
import { open, seal } from './crypto/envelope.ts';
import {
	PasskeyCancelled,
	createPasskey,
	fromBase64Url,
	toBase64Url,
	usePasskey
} from './passkey.ts';

const SECRET = new Uint8Array(32).fill(7);
const CHALLENGE = toBase64Url(new Uint8Array([251, 255, 254]));
const buffer = (...bytes: number[]) => new Uint8Array(bytes).buffer;

function fakeBrowser(prf: unknown) {
	const credential = {
		id: '-_8',
		rawId: buffer(251, 255),
		type: 'public-key',
		response: {
			clientDataJSON: buffer(1),
			attestationObject: buffer(2),
			authenticatorData: buffer(3),
			signature: buffer(4),
			userHandle: buffer(5)
		},
		getClientExtensionResults: () => ({ prf })
	};
	const create = vi.fn().mockResolvedValue(credential);
	const get = vi.fn().mockResolvedValue(credential);
	vi.stubGlobal('navigator', { credentials: { create, get } });
	return { create, get };
}

afterEach(() => vi.unstubAllGlobals());

describe('passkeys', () => {
	it('converts the unpadded web alphabet', () => {
		expect(CHALLENGE).toBe('-__-');
		for (const length of [0, 1, 2, 3, 32]) {
			const data = randomBytes(length);
			expect(fromBase64Url(toBase64Url(data))).toEqual(data);
		}
	});

	it('uses the secret to open the vault key and never puts it in the answer', async () => {
		const { get } = fakeBrowser({ results: { first: SECRET.buffer } });
		const answer = await usePasskey({ challenge: CHALLENGE, rpId: 'localhost' });
		const again = await usePasskey({ challenge: CHALLENGE, rpId: 'localhost' });
		const vaultKey = randomBytes(32);
		const sealed = await seal(answer.wrapKey!, vaultKey, ['vault-key']);
		expect(await open(again.wrapKey!, sealed, ['vault-key'])).toEqual(vaultKey);

		expect(JSON.stringify(answer.credential)).not.toContain(toBase64Url(SECRET).slice(0, 10));
		expect(answer.credential).toEqual({
			id: '-_8',
			rawId: '-_8',
			type: 'public-key',
			response: { clientDataJSON: 'AQ', authenticatorData: 'Aw', signature: 'BA', userHandle: 'BQ' }
		});
		const { publicKey } = get.mock.calls[0][0];
		expect(publicKey.userVerification).toBe('required');
		// Changing this input would lock every saved passkey out of its vault
		expect(new TextDecoder().decode(publicKey.extensions.prf.eval.first)).toBe(
			'passowl/v2/passkey-prf-eval-salt'
		);
	});

	it.each([undefined, {}, { enabled: true }, { results: {} }])(
		'says when the device has no secret: %j',
		async (prf) => {
			fakeBrowser(prf);
			expect((await usePasskey({ challenge: CHALLENGE })).wrapKey).toBeNull();
		}
	);

	it('creates a passkey and leaves out what the server should not see', async () => {
		const { create } = fakeBrowser({ enabled: true, results: { first: SECRET.buffer } });
		const created = await createPasskey({
			challenge: CHALLENGE,
			rp: { name: 'PassOwl' },
			user: { id: 'BQ', name: 'jana', displayName: 'jana' },
			pubKeyCredParams: [],
			excludeCredentials: [{ id: 'BQ', type: 'public-key' }]
		});
		expect(created.credential.response).toEqual({ clientDataJSON: 'AQ', attestationObject: 'Ag' });
		const { publicKey } = create.mock.calls[0][0];
		expect(publicKey.user.id).toEqual(new Uint8Array([5]));
		expect(publicKey.excludeCredentials[0].id).toEqual(new Uint8Array([5]));
	});

	it('explains a cancelled dialog', async () => {
		const { get } = fakeBrowser({});
		get.mockRejectedValue(new DOMException('', 'NotAllowedError'));
		await expect(usePasskey({ challenge: CHALLENGE })).rejects.toThrow(PasskeyCancelled);
		get.mockRejectedValue(new DOMException('', 'SecurityError'));
		await expect(usePasskey({ challenge: CHALLENGE })).rejects.toThrow('nepodporuje');
	});
});
