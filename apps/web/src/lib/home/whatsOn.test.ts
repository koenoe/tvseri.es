import { describe, expect, it } from 'vitest';

import {
  allOnLabel,
  channelLabel,
  channelNumber,
  channelScreen,
} from './whatsOn';

describe('whatsOn', () => {
  it('numbers the channels from 01', () => {
    expect([channelNumber(0), channelNumber(5)]).toEqual(['01', '06']);
  });

  it('marks the screen with its channel', () => {
    expect(channelScreen('01')).toBe('CH 01');
  });

  it('names a channel by its number, network and show', () => {
    expect(channelLabel(0, 'HBO', 'The Wire')).toBe(
      'Channel 01, HBO: The Wire',
    );
  });

  it('names the button to the network’s landing', () => {
    expect(allOnLabel('HBO')).toBe('All on HBO');
  });
});
