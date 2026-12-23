import type { StillsPick } from '@tvseri.es/schemas';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { UNAVAILABLE } from '@/lib/cache/unavailable';
import { StillsSkeleton } from '../Skeletons';
import { STILLS_TYPICAL } from './stillsLayout';

type Props = Parameters<typeof StillsSkeleton>[0];

/** The stills' tiles, by the span each takes in the grid (`STILL_TILE`) */
const tiles = (stills: Props['stills']) =>
  renderToStaticMarkup(<StillsSkeleton stills={stills} />).split(
    ' col-span-(--span) ',
  ).length - 1;

describe('One season in stills’ placeholder', () => {
  it('takes the count of the season drawn', () => {
    const season = { stills: Array(6).fill({}) } as unknown as StillsPick;
    expect(tiles(season)).toBe(6);
  });

  it('draws nothing on a day without a season (the API’s 404)', () => {
    expect(renderToStaticMarkup(<StillsSkeleton stills={null} />)).toBe('');
  });

  it('is the usual one when the API is unavailable', () => {
    expect(tiles(UNAVAILABLE)).toBe(STILLS_TYPICAL);
  });
});
