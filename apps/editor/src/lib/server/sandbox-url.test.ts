import { describe, expect, it } from 'vitest';
import { parseSandboxUrl } from '#lib/server/sandbox-url.ts';

describe('parseSandboxUrl', () => {
  it.each([undefined, ''])('is unset for %j', (value) => {
    expect(parseSandboxUrl(value)).toBeUndefined();
  });

  it.each([
    ['http://127.0.0.1:53211', 'http://127.0.0.1:53211'],
    ['http://127.0.0.1:53211/', 'http://127.0.0.1:53211'],
    ['http://localhost:8000', 'http://localhost:8000'],
    ['http://[::1]:8000', 'http://[::1]:8000'],
  ])('accepts the loopback address %s', (value, origin) => {
    expect(parseSandboxUrl(value)).toBe(origin);
  });

  it.each([
    'http://example.com:8000',
    'http://192.168.1.5:8000',
    'http://0.0.0.0:8000',
    'http://127.0.0.1.example.com:8000',
    'https://127.0.0.1:8000',
    'file:///tmp/anki',
  ])('refuses %s, which is not http on loopback', (value) => {
    expect(() => parseSandboxUrl(value)).toThrow('SANDBOX_URL must be http://');
  });

  it.each([
    'http://127.0.0.1:8000/v1',
    'http://127.0.0.1:8000/?x=1',
    'http://user:pass@127.0.0.1:8000',
  ])('refuses %s, which has more than a host and port', (value) => {
    expect(() => parseSandboxUrl(value)).toThrow('only a scheme, host and port');
  });

  it('refuses a value that is not a URL', () => {
    expect(() => parseSandboxUrl('127.0.0.1:8000:x')).toThrow("SANDBOX_URL isn't a URL");
  });
});
