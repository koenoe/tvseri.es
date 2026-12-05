import type { Premiere, TvSeries } from '@tvseri.es/schemas';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import MarkingProvider from '@/lib/marking/MarkingProvider';

import PremiereTicket from './PremiereTicket';

const premiere: Premiere = {
  date: '2026-11-17',
  daysAway: 3,
  isBig: false,
  kind: 'season-premiere',
  release: 'weekly',
  seasonNumber: 2,
  series: {
    backdropImage: 'https://image.tmdb.org/t/p/w1280/backdrop-1.jpg',
    genres: [],
    id: 1,
    slug: 'dept-q',
    title: 'Dept. Q',
    titleTreatmentImage: '',
  } as unknown as TvSeries,
};

describe('PremiereTicket', () => {
  // the Coming up ticket's label colour: pink is 3.71:1 on the ticket's card
  it('writes its label in the light pink that reads AA on the card', () => {
    const html = renderToStaticMarkup(
      <MarkingProvider>
        <PremiereTicket premiere={premiere} />
      </MarkingProvider>,
    );
    const label = html.match(/<span class="([^"]*)">Season 2 premiere</);
    expect(label?.[1]).toContain('text-pink-light');
  });
});
