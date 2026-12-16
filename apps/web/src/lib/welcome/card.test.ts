import type { WatchProvider } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { pickWhere } from '@/lib/watchProviders/pickWhere';

import {
  cardFor,
  cardOffers,
  excerpt,
  type WelcomeCard,
  welcomeCardOf,
} from './card';

describe('excerpt', () => {
  it('keeps whole sentences up to about three lines', () => {
    const text =
      'A chef comes home to run his family’s sandwich shop. The kitchen is in chaos. His sister wants to sell it. The staff resent him, and the debt keeps growing every week he stays.';
    expect(excerpt(text, 110)).toBe(
      'A chef comes home to run his family’s sandwich shop. The kitchen is in chaos. His sister wants to sell it.',
    );
  });

  it('keeps the first sentence however long it is', () => {
    const text = `${'Long '.repeat(60).trim()}. Short.`;
    expect(excerpt(text, 50)).toBe(`${'Long '.repeat(60).trim()}.`);
  });

  it('keeps a text without a full stop', () => {
    expect(excerpt('No ending here', 50)).toBe('No ending here');
  });

  it('is empty for no overview', () => {
    expect(excerpt('', 50)).toBe('');
  });
});

const provider = (id: number, name: string): WatchProvider => ({
  id,
  logo: `https://image.tmdb.org/t/p/w92/${id}.jpg`,
  logoPath: `/${id}.jpg`,
  name,
});

const NETFLIX = provider(8, 'Netflix');
const NETFLIX_ADS = provider(1796, 'Netflix Standard with Ads');
const DISNEY = provider(337, 'Disney Plus');
const PRIME = provider(9, 'Amazon Prime Video');
const CHANNEL = provider(2100, 'Paramount Plus Apple TV Channel');
const PARAMOUNT = provider(531, 'Paramount Plus');

/** The region's services, in its own order (TMDB's display priority) */
const LISTED = [NETFLIX, DISNEY, PRIME, PARAMOUNT];

/** A card answer as the route builds it for the region */
const answerFor = (stream: ReadonlyArray<WatchProvider>): WelcomeCard => ({
  ageRating: null,
  backdrop: null,
  backdropColor: null,
  genres: '',
  id: 1,
  imdbId: null,
  logo: null,
  offers: cardOffers(stream, LISTED),
  overview: '',
  rating: null,
  seasons: 1,
  service: stream[0] ? { logo: stream[0].logo, name: 'first' } : null,
  title: 'A series',
  year: '2024',
});

/**
 * One answer per region, the member's service picked on the client: the
 * same service the card showed when the route picked it from the
 * services in the URL (`pickWhere`)
 */
describe('cardFor', () => {
  const serviceOf = (
    stream: ReadonlyArray<WatchProvider>,
    services: ReadonlyArray<number>,
  ) => cardFor(answerFor(stream), services).service;

  it('shows the first of the member’s services in the region’s order', () => {
    // in the services' own order Prime comes first; the region lists Disney+ first
    expect(serviceOf([PRIME, DISNEY], [9, 337])).toEqual({
      logo: DISNEY.logo,
      name: 'Disney Plus',
    });
  });

  it('counts an ads plan as the service, by name, under its plain name', () => {
    expect(serviceOf([NETFLIX_ADS], [8])).toEqual({
      logo: NETFLIX_ADS.logo,
      name: 'Netflix',
    });
  });

  it('never counts a channel as the member’s service', () => {
    expect(serviceOf([CHANNEL, PRIME], [531, 9])).toEqual({
      logo: PRIME.logo,
      name: 'Amazon Prime Video',
    });
  });

  it('falls back to the first service it streams on when none is theirs', () => {
    expect(serviceOf([CHANNEL], [8])).toEqual({
      logo: CHANNEL.logo,
      name: 'first',
    });
    expect(serviceOf([PRIME], [])).toEqual({
      logo: PRIME.logo,
      name: 'first',
    });
  });

  it('ignores a service the region doesn’t list', () => {
    expect(serviceOf([provider(99, 'Elsewhere')], [99])).toEqual({
      logo: 'https://image.tmdb.org/t/p/w92/99.jpg',
      name: 'first',
    });
  });

  it('has nothing to show for a series nothing streams', () => {
    expect(serviceOf([], [8])).toBeNull();
  });
});

/**
 * The card's service as the route picked it before the card was one answer
 * per region: `pickWhere` over the member's services the region lists, in
 * the region's order
 */
describe('cardFor matches the server-side pick it replaces', () => {
  const SERIES = {
    backdropColor: '',
    backdropImage: '',
    description: '',
    externalIds: {},
    genres: [],
    id: 1,
    releaseYear: '2024',
    seasons: [],
    title: 'A series',
    titleTreatmentImage: '',
  } as unknown as Parameters<typeof welcomeCardOf>[0];

  const before = (
    stream: ReadonlyArray<WatchProvider>,
    ids: ReadonlyArray<number>,
  ) => {
    const where = pickWhere(
      { stream },
      LISTED.filter((service) => ids.includes(service.id)),
    );
    return where ? { logo: where.logo, name: where.name } : null;
  };

  it.each([
    ['two of theirs', [PRIME, DISNEY], [9, 337]],
    ['an ads plan', [NETFLIX_ADS, PRIME], [8]],
    ['a channel first', [CHANNEL, PRIME], [531, 9]],
    ['only a channel', [CHANNEL], [531]],
    ['none of theirs', [PRIME], [8]],
    ['no services', [DISNEY, PRIME], []],
    ['an id the region doesn’t list', [provider(99, 'Elsewhere')], [99]],
    ['nothing streams it', [], [8, 9]],
  ] as const)('%s', (_name, stream, ids) => {
    const card = welcomeCardOf(SERIES, {
      ageRating: null,
      rating: null,
      where: { listed: LISTED, stream },
    });
    expect(cardFor(card, ids).service).toEqual(before(stream, ids));
  });
});
