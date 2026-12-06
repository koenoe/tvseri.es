import type { AppSearch } from '@tvseri.es/schemas';

import { readSearch } from '@/lib/search/readSearch';
import { searchKey } from '@/lib/search/searchKey';
import {
  buildSections,
  nothingFor,
  type SearchCell,
} from '@/lib/search/sections';

import { publicAppRoute } from '../_lib/appRoute';

const NO_QUERY: AppSearch = {
  first: 'series',
  people: [],
  query: '',
  series: [],
  status: null,
};

const toSeries = (cell: SearchCell): AppSearch['series'][number] => ({
  id: cell.id ?? 0,
  poster: cell.image,
  title: cell.name,
  year: cell.year ?? '',
});

const toPerson = (cell: SearchCell): AppSearch['people'][number] => ({
  id: cell.id ?? 0,
  image: cell.image,
  knownFor: cell.knownFor ?? '',
  name: cell.name,
  role: cell.role ?? '',
});

/**
 * The search sheet's one request: the web overlay's blocks
 * (`buildSections`, its desktop eight posters: the app's wide sheet has
 * room for them) for the same normalised query (`searchKey`), through the
 * same API read. Members by `@handle` stay on the web for now. The same
 * for everyone: signed out, the CDN keeps it for the `medium` life, as the
 * web's `/api/search`.
 */
export const GET = publicAppRoute(
  'medium',
  async (_viewer, req): Promise<AppSearch> => {
    const query = searchKey(req.nextUrl.searchParams.get('q') ?? '');
    if (!query) {
      return NO_QUERY;
    }
    const sections = buildSections(
      { ...(await readSearch(query)), members: [] },
      'desktop',
    );
    const cellsOf = (kind: 'people' | 'shows') =>
      sections.find((section) => section.kind === kind)?.cells ?? [];
    const series = cellsOf('shows').map(toSeries);
    const people = cellsOf('people').map(toPerson);
    return {
      first: sections[0]?.kind === 'people' ? 'people' : 'series',
      people,
      query,
      series,
      status: series.length + people.length === 0 ? nothingFor(query) : null,
    };
  },
);
