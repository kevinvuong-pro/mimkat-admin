import { it, expect, describe } from 'vitest';

import { displayUser, formatConversationTime, formatMessageDateLabel } from './chat-utils';

describe('chat-utils', () => {
  it('formats displayUser cleanly without exposing raw full 36-char UUIDs', () => {
    expect(
      displayUser({
        avatar: null,
        username: 'alice',
        fullName: 'Alice Nguyen',
        id: '12345678-1234-4123-8123-1234567890ab',
      }),
    ).toBe('Alice Nguyen');

    expect(
      displayUser({
        avatar: null,
        fullName: null,
        username: null,
        id: '12345678-1234-4123-8123-1234567890ab',
      }),
    ).toBe('User #123456');
  });

  it('handles invalid ISO dates safely without throwing RangeError', () => {
    expect(
      formatMessageDateLabel('not-a-date', 'en', { today: 'Today', yesterday: 'Yesterday' }),
    ).toBe('—');
    expect(formatConversationTime('not-a-date', 'vi')).toBe('');
  });
});
