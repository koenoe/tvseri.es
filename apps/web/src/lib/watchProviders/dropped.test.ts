import type { WatchProvider } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { droppedNote } from '@/lib/welcome/words';

import { droppedServices } from './dropped';

const provider = (id: number, name: string): WatchProvider => ({
  id,
  logo: `https://image.tmdb.org/t/p/w92/${id}.jpg`,
  logoPath: `/${id}.jpg`,
  name,
});

const NETFLIX = provider(8, 'Netflix');
const BBC = provider(38, 'BBC iPlayer');
const ITVX = provider(41, 'ITVX');
const VIDEOLAND = provider(72, 'Videoland');

describe('droppedServices: the picked services a region switch leaves out', () => {
  it('names the picked services the new region doesn’t offer, in the member’s order', () => {
    // United Kingdom → Netherlands
    expect(droppedServices([BBC, NETFLIX, ITVX], [NETFLIX, VIDEOLAND])).toEqual(
      ['BBC iPlayer', 'ITVX'],
    );
  });

  it('drops nothing when the new region offers every picked service', () => {
    expect(droppedServices([NETFLIX], [VIDEOLAND, NETFLIX])).toEqual([]);
  });

  it('keeps a service the new region offers under another id', () => {
    // Prime Video is 9 in one region and 119 in another
    expect(
      droppedServices(
        [provider(9, 'Amazon Prime Video')],
        [provider(119, 'Amazon Prime Video'), NETFLIX],
      ),
    ).toEqual([]);
  });

  it('names them in the welcome’s note under the new country', () => {
    expect(
      droppedNote(
        droppedServices([BBC, NETFLIX, ITVX], [NETFLIX, VIDEOLAND]),
        'Netherlands',
      ),
    ).toBe(
      'BBC iPlayer and ITVX aren’t offered in Netherlands, so they’re left out.',
    );
  });
});
