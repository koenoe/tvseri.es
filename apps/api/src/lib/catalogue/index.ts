/**
 * The show catalogue: a show (or a list of them) from TMDB with the
 * enrichment a caller draws (the admin's picks, colours, logo checks,
 * MDBList's lists), over the raw TMDB reads in lib/tmdb.
 */

export {
  providerForWrite,
  providersForWrite,
  showForWrite,
  showsForWrite,
  UnknownSeriesError,
  UnknownWatchProviderError,
} from './forWrite';
export { fetchTvSeriesImageChoices } from './imageChoices';
export {
  fetchMostPopularTvSeriesThisMonth,
  fetchTopRatedTvSeries,
  fetchTrendingTvSeries,
} from './lists';
export { fetchNetwork } from './network';
export { getShow } from './show';
export { MARK_COPY, readShow } from './stored';
export { trendingIds } from './trending';
