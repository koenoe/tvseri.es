import type { WhatsOnChannel } from '@tvseri.es/schemas';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { UNAVAILABLE } from '@/lib/cache/unavailable';
import { WhatsOnSkeleton } from '../Skeletons';

const rowsHeld = (
  channels: Parameters<typeof WhatsOnSkeleton>[0]['channels'],
) =>
  renderToStaticMarkup(<WhatsOnSkeleton channels={channels} />).split(
    'data-channel-ghost',
  ).length - 1;

const channels = (count: number) =>
  Array.from({ length: count }, () => ({}) as WhatsOnChannel);

describe('What’s on’s placeholder', () => {
  // on a phone the channels stack under the screen, so a row too many is a
  // page that moves when the block arrives
  it('holds a row for each channel the day has, and nothing without one', () => {
    expect([1, 5, 6].map((count) => rowsHeld(channels(count)))).toEqual([
      1, 5, 6,
    ]);
    expect(
      renderToStaticMarkup(<WhatsOnSkeleton channels={channels(0)} />),
    ).toBe('');
  });

  it('holds the usual six when the day’s could not be read', () => {
    expect(rowsHeld(UNAVAILABLE)).toBe(6);
  });
});
