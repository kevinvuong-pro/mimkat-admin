import { it, expect, describe } from 'vitest';

import { resolveSameOriginPath } from './utils';

describe('resolveSameOriginPath', () => {
  const origin = 'https://admin.mimkat.example';

  it('resolves safe relative paths with query and hash', () => {
    expect(resolveSameOriginPath('/messages?conversation=123#latest', origin)).toBe(
      '/messages?conversation=123#latest',
    );
  });

  it('resolves same-origin absolute URLs to relative paths', () => {
    expect(resolveSameOriginPath('https://admin.mimkat.example/sessions', origin)).toBe(
      '/sessions',
    );
  });

  it('rejects cross-origin and protocol-relative URLs', () => {
    expect(resolveSameOriginPath('https://evil.example/phish', origin)).toBeNull();
    expect(resolveSameOriginPath('//evil.example/phish', origin)).toBeNull();
  });

  it('returns null for empty input', () => {
    expect(resolveSameOriginPath('', origin)).toBeNull();
    expect(resolveSameOriginPath(null, origin)).toBeNull();
  });
});
