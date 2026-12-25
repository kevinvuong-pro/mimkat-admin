import { it, expect, describe } from 'vitest';

import { displayUser, formatConversationTime, formatMessageDateLabel } from './chat-utils';

describe('chat-utils', () => {
  it('formats displayUser cleanly in Vietnamese without exposing raw full 36-char UUIDs', () => {
    expect(
      displayUser({
        avatar: null,
        username: 'minhquan',
        fullName: 'Nguyễn Minh Quân',
        id: '12345678-1234-4123-8123-1234567890ab',
      }),
    ).toBe('Nguyễn Minh Quân');

    expect(
      displayUser({
        avatar: null,
        fullName: null,
        username: null,
        id: '12345678-1234-4123-8123-1234567890ab',
      }),
    ).toBe('Thành viên #123456');
  });

  it('handles invalid ISO dates safely without throwing RangeError', () => {
    expect(formatMessageDateLabel('not-a-date', { today: 'Hôm nay', yesterday: 'Hôm qua' })).toBe(
      '—',
    );
    expect(formatConversationTime('not-a-date')).toBe('');
  });
});
