import { describe, expect, it } from 'vitest';

import { channelLabel, channelNumber } from './whatsOn';

describe('whatsOn', () => {
  it('numbers the channels from 01', () => {
    expect([channelNumber(0), channelNumber(5)]).toEqual(['01', '06']);
  });

  it('names a channel by its number, network and show', () => {
    expect(channelLabel(0, 'HBO', 'The Wire')).toBe(
      'Channel 01, HBO: The Wire',
    );
  });
});
