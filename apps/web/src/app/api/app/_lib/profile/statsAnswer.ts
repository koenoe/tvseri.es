import 'server-only';

import type {
  AppProfileStats,
  StatsCountries,
  StatsDaily,
  StatsFavoritesCount,
  StatsFinished,
  StatsGenreItem,
  StatsNewOrBack,
  StatsProviderItem,
  StatsShows,
  StatsSpotlight,
  StatsSummary,
  StatsWatchedSeriesItem,
  StatsWeeklyItem,
  StatsWhen,
} from '@tvseri.es/schemas';
import {
  formatDuration,
  formatRuntime,
  knownColorOrEmpty,
  plural,
  yearWeekIndex,
} from '@tvseri.es/utils';
import { isUnavailable, UNAVAILABLE } from '@/lib/cache/unavailable';
import { episodeRun } from '@/lib/marking/copy';
import {
  busiestDayText,
  busiestWeekText,
  dayCounts,
  intensityStep,
  streakText,
} from '@/lib/stats/everydayModel';
import { finishedFacts, finishedTile } from '@/lib/stats/finishedModel';
import { spotlightCard } from '@/lib/stats/firstlastModel';
import { getStatsPageYears } from '@/lib/stats/getYears';
import {
  buildTiles,
  longestStreakYet,
  streakBracket,
} from '@/lib/stats/headerModel';
import {
  getCountries,
  getDaily,
  getFavoritesCount,
  getFinished,
  getGenres,
  getNewOrBack,
  getPopular,
  getProfileCounts,
  getProviders,
  getSeriesArt,
  getShows,
  getSpotlight,
  getStatsUser,
  getSummary,
  getWatchedSeries,
  getWeekly,
  getWhen,
} from '@/lib/stats/loaders';
import { rankCountries } from '@/lib/stats/mapModel';
import {
  alsoBigText,
  bingeText,
  dominantSeries,
  longDay,
  nightLine,
  pickBinge,
} from '@/lib/stats/nightModel';
import { unwatchedPopular } from '@/lib/stats/popularModel';
import { headline, sentenceText, yearSentence } from '@/lib/stats/sentence';
import { buildServices } from '@/lib/stats/servicesModel';
import { buildTimeline, endReference } from '@/lib/stats/showsModel';
import {
  hasShareCard,
  nextUtcYear,
  parseStatsYear,
  yearState,
} from '@/lib/stats/statsYear';
import {
  bulkNote,
  daytimeText,
  nightShareText,
  peakText,
} from '@/lib/stats/whenModel';

import { AppNotFound, degradedIf } from '../appRoute';
import { formatWatchesOn } from './profileUser';

const statusWord = (
  kind: 'synced' | 'listed' | 'unlisted',
  username: string,
) =>
  kind === 'synced'
    ? 'Synced'
    : kind === 'listed'
      ? `In ${username}’s services`
      : `Not in ${username}’s services`;

const statusShortWord = (kind: 'synced' | 'listed' | 'unlisted') =>
  kind === 'synced' ? 'Synced' : kind === 'listed' ? 'Listed' : 'Not listed';

/**
 * A series' art; a read that throws counts as failed, as `Unavailable` does
 * (the tile goes without art, and the answer is kept only briefly)
 */
const artOf = (id: number) => getSeriesArt(id).catch(() => UNAVAILABLE);

/**
 * The genre landing's slug (`sci-fi-fantasy`, as `GENRES` in
 * @tvseri.es/constants names them). Not `toSlug`: slugify spells `&` as
 * "and" (`sci-fi-and-fantasy`), a landing that doesn't exist.
 */
const slugifyGenre = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/**
 * `GET /api/app/u/[username]/stats/[year]`: public (works signed out!),
 * viewer-blind, CDN-cached per `CACHE_HEADERS.stats` / `statsCurrent`; an
 * answer with a section that didn't load is marked degraded, so the CDN
 * keeps it only for the outage life.
 */
export async function answerProfileStats(
  username: string,
  yearParam: string,
): Promise<AppProfileStats> {
  const now = new Date();
  const year = parseStatsYear(yearParam, nextUtcYear(now));
  if (!year) {
    throw new AppNotFound();
  }

  const userLoaded = await getStatsUser(username);
  if (isUnavailable(userLoaded)) {
    throw new Error('Stats user unavailable');
  }
  if (!userLoaded) {
    throw new AppNotFound();
  }

  const state = yearState(year, now);
  if (state === 'future') {
    throw new AppNotFound();
  }

  const [
    countsLoaded,
    yearsLoaded,
    summaryLoaded,
    favCountLoaded,
    spotlightLoaded,
    weeklyLoaded,
    genresLoaded,
    providersLoaded,
    countriesLoaded,
    watchedSeriesLoaded,
    showsLoaded,
    finishedLoaded,
    dailyLoaded,
    whenLoaded,
    newOrBackLoaded,
    popularLoaded,
  ] = await Promise.all([
    getProfileCounts(userLoaded.id),
    getStatsPageYears(userLoaded.id),
    getSummary(userLoaded.id, year),
    getFavoritesCount(userLoaded.id, year),
    getSpotlight(userLoaded.id, year),
    getWeekly(userLoaded.id, year),
    getGenres(userLoaded.id, year),
    getProviders(userLoaded.id, year),
    getCountries(userLoaded.id, year),
    getWatchedSeries(userLoaded.id, year),
    getShows(userLoaded.id, year),
    getFinished(userLoaded.id, year),
    getDaily(userLoaded.id, year),
    getWhen(userLoaded.id, year),
    getNewOrBack(userLoaded.id, year),
    getPopular(year),
  ]);

  if (isUnavailable(summaryLoaded)) {
    throw new Error('Stats summary unavailable');
  }

  const summary: StatsSummary = summaryLoaded;
  const favCount: StatsFavoritesCount = isUnavailable(favCountLoaded)
    ? { current: 0, previous: 0 }
    : favCountLoaded;
  const spotlight: StatsSpotlight = isUnavailable(spotlightLoaded)
    ? { first: null, last: null }
    : spotlightLoaded;
  const weekly: ReadonlyArray<StatsWeeklyItem> = isUnavailable(weeklyLoaded)
    ? []
    : weeklyLoaded;
  const genres: ReadonlyArray<StatsGenreItem> = isUnavailable(genresLoaded)
    ? []
    : genresLoaded;
  const providers: ReadonlyArray<StatsProviderItem> = isUnavailable(
    providersLoaded,
  )
    ? []
    : providersLoaded;
  const countries: StatsCountries = isUnavailable(countriesLoaded)
    ? {}
    : countriesLoaded;
  const watchedSeries: ReadonlyArray<StatsWatchedSeriesItem> = isUnavailable(
    watchedSeriesLoaded,
  )
    ? []
    : watchedSeriesLoaded;
  const showsData: StatsShows = isUnavailable(showsLoaded)
    ? { shows: [] }
    : showsLoaded;
  const finishedData: StatsFinished = isUnavailable(finishedLoaded)
    ? { count: 0, shows: [] }
    : finishedLoaded;
  const dailyData: StatsDaily = isUnavailable(dailyLoaded)
    ? {
        activeDays: 0,
        busiestDay: null,
        busiestWeek: null,
        days: [],
        longestStreak: null,
      }
    : dailyLoaded;
  const whenData: StatsWhen = isUnavailable(whenLoaded)
    ? {
        biggestNight: null,
        bulkExcluded: 0,
        daytime: { weekday: 0, weekend: 0 },
        episodes: 0,
        hours: new Array<number>(24).fill(0),
        otherNights: [],
        timeUnknown: 0,
        timeZone: 'UTC',
        weekdays: new Array<number>(7).fill(0),
      }
    : whenLoaded;
  const newOrBackData: StatsNewOrBack = isUnavailable(newOrBackLoaded)
    ? { back: [], new: [] }
    : newOrBackLoaded;

  const counts = isUnavailable(countsLoaded)
    ? { episodes: 0, finished: 0, followers: 0, following: 0 }
    : countsLoaded;
  const { watchesOn, watchesOnExtra } = formatWatchesOn(
    userLoaded.watchProviders,
  );
  const identity: AppProfileStats['identity'] = {
    createdAt: userLoaded.createdAt,
    episodesCount: counts.episodes,
    finishedCount: counts.finished,
    followersCount: counts.followers,
    following: null,
    followingCount: counts.following,
    followsYou: false,
    id: userLoaded.id,
    isDayZero: counts.episodes === 0,
    isOwner: false,
    username: userLoaded.username,
    watchesOn,
    watchesOnExtra,
  };

  const joinedYear = new Date(userLoaded.createdAt).getUTCFullYear() || year;
  const sortedYears = isUnavailable(yearsLoaded) ? [] : yearsLoaded.years;
  const otherWeeks = await Promise.all(
    sortedYears.map((entry) =>
      entry.year === year ? null : getWeekly(userLoaded.id, entry.year),
    ),
  );
  const weeklyByYear = otherWeeks.map((loaded) =>
    loaded === null ? weekly : isUnavailable(loaded) ? [] : loaded,
  );

  const yearsSummary: AppProfileStats['years'] = sortedYears.map(
    (entry, idx) => {
      const wks = new Array<number>(53).fill(0);
      for (const item of weeklyByYear[idx] ?? []) {
        if (item.week >= 0 && item.week < 53) {
          wks[item.week] = item.episodes;
        }
      }
      return {
        episodeCount: entry.episodes,
        weeklyCounts: wks,
        year: entry.year,
      };
    },
  );
  if (!yearsSummary.some((y) => y.year === year)) {
    const wks = new Array<number>(53).fill(0);
    for (const item of weekly) {
      if (item.week >= 0 && item.week < 53) {
        wks[item.week] = item.episodes;
      }
    }
    yearsSummary.unshift({
      episodeCount: summary.current.episodeCount,
      weeklyCounts: wks,
      year,
    });
  }

  const latestNonEmptyYear =
    sortedYears.find((y) => y.episodes > 0 && y.year !== year)?.year ?? null;
  const isEmpty = summary.current.episodeCount === 0;

  // Weekly counts for the chart
  const weeklyCounts = new Array<number>(53).fill(0);
  for (const item of weekly) {
    if (item.week >= 0 && item.week < 53) {
      weeklyCounts[item.week] = item.episodes;
    }
  }
  const maxWeekVal = Math.max(0, ...weeklyCounts);
  const peakWeekIndex =
    maxWeekVal > 0 ? weeklyCounts.indexOf(maxWeekVal) : null;
  const currentWeekIndex =
    state === 'current' ? yearWeekIndex(now.getTime(), year) : null;
  const bracket = streakBracket(dailyData.longestStreak, year);

  const sortedGenres = [...genres].sort((a, b) => b.count - a.count);
  const topGenres = sortedGenres.slice(0, 2).map((g) => g.genre);
  const topProvider =
    [...providers].sort((a, b) => b.count - a.count)[0]?.name ?? null;

  const sentence = sentenceText(
    yearSentence({
      genres: topGenres,
      joinedYear,
      longestStreakYet: longestStreakYet(summary.current.longestStreak, []),
      provider: topProvider,
      state,
      summary,
      username: userLoaded.username,
      year,
    }),
  );

  const tiles = buildTiles({
    favorites: favCount,
    firstYear: year === joinedYear,
    summary,
    year,
  });
  const tileIdMap: Record<
    (typeof tiles)[number]['icon'],
    AppProfileStats['glance']['tiles'][number]['id']
  > = {
    average: 'average',
    episodes: 'episodes',
    favorites: 'favourites',
    runtime: 'runtime',
    series: 'series',
    streak: 'streak',
  };

  // Shows timeline
  const finishedIds = new Set(finishedData.shows.map((s) => s.id));
  const reference = endReference(showsData.shows, year, state);
  const timeline = buildTimeline(showsData.shows, finishedIds, year, reference);
  const rawShowById = new Map(showsData.shows.map((s) => [s.id, s]));

  // Finished showcase & Biggest night series art, read at once
  const dominant = whenData.biggestNight
    ? dominantSeries(whenData.biggestNight.items)
    : undefined;
  const secondNight = whenData.otherNights[0];
  const secondDominant = secondNight
    ? dominantSeries(secondNight.items)
    : undefined;
  const bingeShow = pickBinge(showsData.shows);
  const [finishedArt, dominantArt, secondArt, bingeArt] = await Promise.all([
    Promise.all(finishedData.shows.slice(0, 6).map((s) => artOf(s.id))),
    dominant ? artOf(dominant.seriesId) : null,
    secondDominant ? artOf(secondDominant.seriesId) : null,
    bingeShow ? artOf(bingeShow.id) : null,
  ]);

  const mapMoment = (
    item: StatsSpotlight['first'],
  ): AppProfileStats['firstAndLast']['first'] => {
    if (!item) {
      return null;
    }
    const card = spotlightCard(item);
    return {
      backdrop: card.backdrop ?? '',
      backdropColor: knownColorOrEmpty(card.color),
      code: card.code,
      dateText: card.date,
      episodeTitle: card.episodeTitle,
      logo: card.logo ?? '',
      providerLogo: item.watchProviderLogo ?? null,
      runtimeText: card.duration ?? '',
      seriesId: item.tvSeries.id,
      slug: item.tvSeries.slug,
      still: item.episode.stillImage ?? '',
      title: card.title,
    };
  };

  // Every day grid & monthly counts
  const countsPerDay = dayCounts(year, dailyData.days);
  const jan1 = Date.UTC(year, 0, 1);
  const everyDayCells: AppProfileStats['everyDay']['days'] = countsPerDay.map(
    (count, dayOffset) => {
      const iso = new Date(jan1 + dayOffset * 86400000)
        .toISOString()
        .slice(0, 10);
      return {
        count,
        date: iso,
        step: intensityStep(count),
      };
    },
  );
  const currentYearMonths =
    sortedYears.find((y) => y.year === year)?.months.map((m) => m.episodes) ??
    new Array<number>(12).fill(0);

  // Biggest night
  let biggestNight: AppProfileStats['biggestNight'] = null;
  if (whenData.biggestNight && dominant) {
    const resolvedArt = isUnavailable(dominantArt) ? null : dominantArt;
    const range = episodeRun(
      dominant.items.map((i) => ({
        episodeNumber: i.episodeNumber,
        seasonNumber: i.seasonNumber,
      })),
    );
    const secondResolved = isUnavailable(secondArt) ? null : secondArt;
    const bingeResolved = isUnavailable(bingeArt) ? null : bingeArt;
    biggestNight = {
      alsoBigText: secondNight
        ? (alsoBigText(
            secondNight.items,
            secondNight.date,
            secondResolved?.seasons ?? null,
          ) ?? null)
        : null,
      backdrop: resolvedArt?.backdropImage ?? '',
      backdropColor: knownColorOrEmpty(resolvedArt?.backdropColor),
      bingeText: bingeShow
        ? bingeText(bingeShow, bingeResolved?.seasons ?? null)
        : null,
      countText: plural(whenData.biggestNight.episodes, 'episode'),
      dateText: longDay(whenData.biggestNight.date),
      logo: resolvedArt?.titleTreatmentImage ?? '',
      logoRatio: null,
      nightLine:
        nightLine(dominant.items, resolvedArt?.seasons ?? null) ??
        plural(dominant.items.length, 'episode'),
      range,
      runtimeText: formatDuration(whenData.biggestNight.runtimeMinutes),
      seriesId: dominant.seriesId,
      slug: dominant.slug,
      title: dominant.title,
    };
  }

  // Genres
  const topGenreMax = sortedGenres[0]?.count ?? 0;
  const genreItems: AppProfileStats['genres'] = sortedGenres
    .slice(0, 10)
    .map((g) => ({
      count: g.count,
      fraction: topGenreMax > 0 ? g.count / topGenreMax : 0,
      name: g.genre,
      slug: slugifyGenre(g.genre),
    }));

  // Services
  const builtServices = buildServices(
    providers,
    userLoaded.watchProviders,
    year,
  );
  const usedMax = builtServices.used[0]?.bar ?? 100;

  // Countries
  const rankedCountries = rankCountries(countries);
  const topCountryCount = rankedCountries[0]?.count ?? 0;

  // Popular unwatched
  const popularList = isUnavailable(popularLoaded) ? [] : popularLoaded;
  const watchedIds = watchedSeries.map((s) => s.id);
  const unwatched = unwatchedPopular(popularList, watchedIds);

  const shareAllowed = hasShareCard(year, now) && !isEmpty;

  const degraded = [
    countsLoaded,
    yearsLoaded,
    favCountLoaded,
    spotlightLoaded,
    weeklyLoaded,
    genresLoaded,
    providersLoaded,
    countriesLoaded,
    watchedSeriesLoaded,
    showsLoaded,
    finishedLoaded,
    dailyLoaded,
    whenLoaded,
    newOrBackLoaded,
    popularLoaded,
    ...otherWeeks,
    ...finishedArt,
    dominantArt,
    secondArt,
    bingeArt,
  ].some(isUnavailable);

  const answer: AppProfileStats = {
    biggestNight,
    countries: {
      items: rankedCountries.slice(0, 6).map((c) => ({
        code: c.code ?? '',
        count: c.count,
        fraction: topCountryCount > 0 ? c.count / topCountryCount : 0,
        name: c.name,
      })),
      totalCount: rankedCountries.length,
    },
    empty: isEmpty,
    everyDay: {
      activeDays: dailyData.activeDays,
      busiestDayText: busiestDayText(dailyData.busiestDay) ?? null,
      busiestWeekText: busiestWeekText(dailyData.busiestWeek) ?? null,
      days: everyDayCells,
      monthlyCounts: currentYearMonths,
      streakText: streakText(dailyData.longestStreak, year) ?? null,
    },
    finished: {
      items: finishedData.shows.slice(0, 6).map((show, idx) => {
        const tile = finishedTile(show, year);
        const art = finishedArt[idx];
        const resolvedArt = isUnavailable(art) ? null : art;
        return {
          backdrop: resolvedArt?.backdropImage ?? '',
          backdropColor: knownColorOrEmpty(resolvedArt?.backdropColor),
          facts: finishedFacts(tile).map((f) => f.text),
          finishedDateText: tile.finished,
          logo: resolvedArt?.titleTreatmentImage ?? '',
          logoRatio: null,
          runtimeText: tile.duration ?? '',
          seriesId: show.id,
          slug: show.slug,
          title: show.title,
        };
      }),
      totalCount: finishedData.count,
    },
    firstAndLast: {
      first: mapMoment(spotlight.first),
      last: mapMoment(spotlight.last),
    },
    genres: genreItems,
    glance: {
      currentWeekIndex,
      headline: headline(summary, state),
      peakWeekIndex,
      sentence,
      streakBracket: bracket
        ? {
            endWeek: Math.round(
              ((bracket.left + bracket.width) / 100) * 53 - 1,
            ),
            label: bracket.label,
            startWeek: Math.round((bracket.left / 100) * 53),
          }
        : null,
      tiles: tiles.map((t) => ({
        deltaText: t.delta.amount ?? null,
        deltaTone:
          t.delta.direction === 'up'
            ? 'cyan'
            : t.delta.direction === 'down'
              ? 'pink'
              : 'neutral',
        id: tileIdMap[t.icon],
        label: t.label,
        subtext: t.delta.versus || null,
        value: t.value,
      })),
      weeklyCounts,
    },
    hasShareCard: shareAllowed,
    identity,
    isCurrentYear: state === 'current',
    latestNonEmptyYear,
    newOrBack:
      newOrBackData.new.length + newOrBackData.back.length > 0
        ? {
            backCount: newOrBackData.back.length,
            backPosters: newOrBackData.back.slice(0, 5).map((s) => ({
              backdropColor: '',
              poster: s.posterImage ?? '',
              seriesId: s.id,
              slug: s.slug,
              title: s.title,
            })),
            firstTimeCount: newOrBackData.new.length,
            firstTimePosters: newOrBackData.new.slice(0, 5).map((s) => ({
              backdropColor: '',
              poster: s.posterImage ?? '',
              seriesId: s.id,
              slug: s.slug,
              title: s.title,
            })),
          }
        : null,
    popularUnwatched: unwatched.map((p) => ({
      backdropColor: '',
      poster: p.posterImage ?? '',
      seriesId: p.id,
      slug: p.slug,
      title: p.title,
      year: '',
    })),
    services: {
      unused: builtServices.unused.map((u) => ({
        logo: u.logo ?? '',
        name: u.name,
        statusLong: u.line,
        statusShort: 'Unused',
      })),
      used: builtServices.used.map((u) => ({
        count: Number.parseInt(u.shows, 10) || 0,
        fraction: usedMax > 0 ? u.bar / 100 : 0,
        logo: u.logo ?? '',
        name: u.name,
        statusKind: u.status === 'unlisted' ? 'not-listed' : u.status,
        statusLong: statusWord(u.status, userLoaded.username),
        statusShort: statusShortWord(u.status),
        subtitle: u.line,
        topShows: [],
      })),
      usedCount: builtServices.count,
    },
    shareCardPath: shareAllowed
      ? `/u/${userLoaded.username}/stats/${year}/card`
      : null,
    shows: {
      items: timeline.rows.map((r, orderIndex) => {
        const raw = rawShowById.get(r.id);
        return {
          activeWeeks: [...r.weeks],
          backdropColor: '',
          episodeCount: raw?.episodes ?? 0,
          firstWeek: r.start,
          lastWeek: r.end,
          months: r.months,
          orderIndex,
          poster: raw?.posterImage ?? '',
          rank: r.rank,
          runtimeText: r.hours || (formatRuntime(raw?.runtimeMinutes) ?? ''),
          seriesId: r.id,
          slug: raw?.slug ?? '',
          status: r.live
            ? 'still-watching'
            : finishedIds.has(r.id)
              ? 'finished'
              : 'paused',
          title: r.title,
          totalMinutes: raw?.runtimeMinutes ?? 0,
        };
      }),
      totalCount: timeline.total,
    },
    when: {
      bulkNote: bulkNote(whenData.bulkExcluded, whenData.timeUnknown) ?? null,
      daytimeText: daytimeText(whenData.daytime) ?? null,
      headline: peakText(whenData.weekdays, whenData.hours) ?? null,
      hours: [...whenData.hours],
      nightShareText: nightShareText(whenData.hours) ?? null,
      weekdays: [...whenData.weekdays],
    },
    year,
    years: yearsSummary,
  };
  return degradedIf(answer, degraded);
}
