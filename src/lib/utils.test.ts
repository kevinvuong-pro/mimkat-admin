import { it, expect, describe } from 'vitest';

import { resolveSameOriginPath, resolvePostAuthDestination } from './utils';

describe('resolveSameOriginPath', () => {
  const origin = 'https://admin.gia-pha.example';

  it('resolves safe relative paths with query and hash', () => {
    expect(resolveSameOriginPath('/messages?conversation=123#latest', origin)).toBe(
      '/messages?conversation=123#latest',
    );
  });

  it('resolves same-origin absolute URLs to relative paths', () => {
    expect(resolveSameOriginPath('https://admin.gia-pha.example/sessions', origin)).toBe(
      '/sessions',
    );
  });

  it('rejects cross-origin, protocol-relative, and same-origin double-slash/backslash URLs', () => {
    expect(resolveSameOriginPath('https://evil.example/phish', origin)).toBeNull();
    expect(resolveSameOriginPath('//evil.example/phish', origin)).toBeNull();
    expect(
      resolveSameOriginPath('https://admin.gia-pha.example//evil.example/phish', origin),
    ).toBeNull();
    expect(
      resolveSameOriginPath('https://admin.gia-pha.example/\\evil.example/phish', origin),
    ).toBeNull();
    expect(resolveSameOriginPath('/\t/evil.example', origin)).toBeNull();
  });

  it('returns null for empty input', () => {
    expect(resolveSameOriginPath('', origin)).toBeNull();
    expect(resolveSameOriginPath(null, origin)).toBeNull();
  });
});

describe('resolvePostAuthDestination', () => {
  const origin = 'https://admin.gia-pha.example';

  it('rejects auth loop destinations and falls back to /home', () => {
    expect(resolvePostAuthDestination('/login', '/home', origin)).toBe('/home');
    expect(resolvePostAuthDestination('/register?foo=1', '/home', origin)).toBe('/home');
    expect(resolvePostAuthDestination('/auth/callback', '/home', origin)).toBe('/home');
    expect(resolvePostAuthDestination('/messages?conversation=1', '/home', origin)).toBe(
      '/messages?conversation=1',
    );
  });
});
