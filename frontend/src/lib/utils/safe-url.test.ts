import { describe, expect, it } from 'vitest';
import { normalizeUrl, toSafeUrl } from './safe-url.ts';

describe('toSafeUrl', () => {
	it.each([
		['https://example.com/a?b=c', 'https://example.com/a?b=c'],
		['http://example.com', 'http://example.com/'],
		['  example.com/login ', 'https://example.com/login'],
		['localhost:3000/x', 'https://localhost:3000/x']
	])('accepts %s', (input, expected) => {
		expect(toSafeUrl(input)).toBe(expected);
	});

	it.each([
		'javascript:alert(1)',
		' JaVaScRiPt:alert(1)',
		'java\nscript:alert(1)',
		'\u0001javascript:alert(1)',
		'data:text/html,<script>1</script>',
		'vbscript:x',
		'file:///etc/passwd',
		'blob:https://example.com/1',
		'https://',
		'',
		null,
		undefined
	])('refuses %j', (input) => {
		expect(toSafeUrl(input)).toBeNull();
	});
});

describe('normalizeUrl', () => {
	it('keeps empty values empty and rejects unsafe ones', () => {
		expect(normalizeUrl('  ')).toBeNull();
		expect(normalizeUrl('example.com')).toBe('https://example.com/');
		expect(() => normalizeUrl('javascript:alert(1)')).toThrow();
	});
});
