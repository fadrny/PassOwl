import { describe, expect, it } from 'vitest';
import { utf8 } from './encoding.ts';
import { fromBase32, parseTotp, secondsLeft, toBase32, totpCode } from './totp.ts';

const SEED = '12345678901234567890';

describe('totp', () => {
	// RFC 6238, Appendix B
	it.each([
		[59, '94287082', '46119246', '90693936'],
		[1111111109, '07081804', '68084774', '25091201'],
		[1111111111, '14050471', '67062674', '99943326'],
		[1234567890, '89005924', '91819424', '93441116'],
		[2000000000, '69279037', '90698825', '38618901'],
		[20000000000, '65353130', '77737706', '47863826']
	])('matches the RFC vectors at %i s', async (time, sha1, sha256, sha512) => {
		const code = (hash: 'SHA-1' | 'SHA-256' | 'SHA-512', length: number) =>
			totpCode(
				{ secret: utf8(SEED.repeat(4).slice(0, length)), hash, digits: 8, period: 30 },
				time * 1000
			);
		expect(await code('SHA-1', 20)).toBe(sha1);
		expect(await code('SHA-256', 32)).toBe(sha256);
		expect(await code('SHA-512', 64)).toBe(sha512);
	});

	it('reads a key typed by hand and from a QR code', () => {
		const secret = toBase32(utf8(SEED));
		const plain = parseTotp(` ${secret.toLowerCase().replace(/(.{4})/g, '$1 ')}`);
		expect(plain).toEqual({ secret: utf8(SEED), hash: 'SHA-1', digits: 6, period: 30 });
		expect(
			parseTotp(
				`otpauth://totp/Web:jan%40a.cz?secret=${secret}&issuer=Web&algorithm=SHA256&digits=8&period=60`
			)
		).toEqual({ secret: utf8(SEED), hash: 'SHA-256', digits: 8, period: 60 });
	});

	it.each([
		'',
		'123456',
		'není klíč',
		'ABC',
		'steam://JBSWY3DPEHPK3PXP',
		'otpauth://hotp/X?secret=JBSWY3DPEHPK3PXP&counter=1',
		'otpauth-migration://offline?data=CjEKCkhl',
		'otpauth://totp/X?secret=JBSWY3DPEHPK3PXP&digits=20',
		'otpauth://totp/X?secret=JBSWY3DPEHPK3PXP&period=0',
		'otpauth://totp/X?secret=JBSWY3DPEHPK3PXP&algorithm=MD5'
	])('refuses %j', (text) => {
		expect(parseTotp(text)).toBeNull();
	});

	it('counts down to the next code', () => {
		const key = parseTotp('JBSWY3DPEHPK3PXP')!;
		expect([0, 29_999, 30_000].map((now) => secondsLeft(key, now))).toEqual([30, 1, 30]);
	});

	it('converts Base32 both ways (RFC 4648)', () => {
		expect(toBase32(utf8('foobar'))).toBe('MZXW6YTBOI');
		expect(fromBase32('MZXW6YTBOI======')).toEqual(utf8('foobar'));
		expect(fromBase32('0189')).toBeNull();
	});
});
