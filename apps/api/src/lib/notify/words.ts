import { episodeCode, type SeriesFacts } from '@tvseri.es/schemas';
import {
  buildPosterImageUrl,
  daysBetweenUtc,
  plural,
  zonedParts,
} from '@tvseri.es/utils';

import type { EveningNews } from './evening';
import type { MorningNews } from './morning';

/**
 * What a message says. Always "is out", never "today": it may be read the
 * morning after.
 */
export type Words = Readonly<{ body: string; title: string }>;

const LIST = new Intl.ListFormat('en-GB', { type: 'conjunction' });
export const listOf = (items: ReadonlyArray<string>) => LIST.format(items);

const day = new Intl.DateTimeFormat('en-US', {
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});
const dayWithYear = new Intl.DateTimeFormat('en-US', {
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
  year: 'numeric',
});
const weekday = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC',
  weekday: 'long',
});

/** From here on a day needs its year to be told from this year's */
const FAR_DAYS = 330;

/** "October 27", with its year when that is about a year off or more */
const dayWords = (date: string, today: string) =>
  (daysBetweenUtc(today, date) > FAR_DAYS ? dayWithYear : day).format(
    Date.parse(date),
  );

/** How many more an "Also" names before it counts */
const MAX_NAMED = 3;

const alsoList = (names: ReadonlyArray<string>) =>
  names.length > MAX_NAMED
    ? listOf([...names.slice(0, MAX_NAMED), `${names.length - MAX_NAMED} more`])
    : listOf(names);

export const pictureOf = (facts: SeriesFacts): string | undefined =>
  facts.posterPath ? buildPosterImageUrl(facts.posterPath) : undefined;

const codesOf = (season: number, episodes: ReadonlyArray<number>) => {
  const codes = episodes.map((episode) =>
    episodeCode({ episodeNumber: episode, seasonNumber: season }),
  );
  return codes.length > 2 ? `${codes[0]} to ${codes.at(-1)}` : listOf(codes);
};

const startsWords = (
  news: Extract<EveningNews, { what: 'starts' }>,
  today: string,
): Words => {
  const { facts, of, out, season, weekly } = news;
  const isFirst = season === 1;
  const allOut = out === of && of > 1;
  const title = isFirst
    ? `${facts.title} ${allOut ? 'is out' : 'has started'}`
    : `${facts.title} is back`;
  if (allOut) {
    return {
      body: `All ${of} episodes of Season ${season} are out.`,
      title,
    };
  }
  const every = weekly
    ? `every ${weekday.format(Date.parse(weekly.day))}${weekly.until ? ` until ${dayWords(weekly.until, today)}` : ''}`
    : null;
  if (out === 1 && !isFirst) {
    return {
      body: `Season ${season} has started${every ? `, ${every}` : ''}.`,
      title,
    };
  }
  const opening =
    out === 1
      ? 'The first episode is out'
      : `The first ${out} episodes${isFirst ? '' : ` of Season ${season}`} are out`;
  return { body: `${opening}${every ? `, then ${every}` : ''}.`, title };
};

/** "7 hours", "45 minutes": how long is left, roughly */
const leftWords = (minutes: number) =>
  minutes < 90
    ? plural(Math.max(5, Math.round(minutes / 5) * 5), 'minute')
    : plural(Math.round(minutes / 60), 'hour');

const eveningLead = (
  news: EveningNews,
  today: string,
  /** What is left of a complete season, null when a runtime is missing */
  minutesLeft: number | null,
): Words => {
  const { facts, season } = news;
  switch (news.what) {
    case 'starts':
      return startsWords(news, today);
    case 'complete':
      return {
        body: `All of Season ${season} is out. You have ${
          minutesLeft
            ? leftWords(minutesLeft)
            : plural(news.left.length, 'episode')
        } to go.`,
        title: facts.title,
      };
    case 'episode': {
      const codes = codesOf(season, news.episodes);
      const are = news.episodes.length === 1 ? 'is' : 'are';
      const after = news.ends
        ? `, the last of ${news.ends === 'series' ? 'the series' : `Season ${season}`}.`
        : news.next
          ? `. The next one is on ${dayWords(news.next, today)}.`
          : '.';
      return { body: `${codes} ${are} out${after}`, title: facts.title };
    }
  }
};

const eveningName = (news: EveningNews) => {
  const { facts, season } = news;
  switch (news.what) {
    case 'starts':
      return `Season ${season} of ${facts.title}`;
    case 'complete':
      return `all of Season ${season} of ${facts.title}`;
    case 'episode':
      return news.episodes.length > 2
        ? `${news.episodes.length} episodes of ${facts.title}`
        : `${facts.title} ${codesOf(season, news.episodes)}`;
  }
};

/** "in July", "in July last year", "in July 2023", on the member's clock */
const monthWords = (at: number, now: number, zone: string) => {
  const then = zonedParts(at, zone);
  const today = zonedParts(now, zone);
  const month = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    timeZone: zone,
  }).format(at);
  if (then.year === today.year) {
    return then.month === today.month ? 'this month' : `in ${month}`;
  }
  return then.year === today.year - 1
    ? `in ${month} last year`
    : `in ${month} ${then.year}`;
};

const DAYS = { month: 30.44, week: 7, year: 365.25 };

/** "in a day", "in 5 days", "in 9 weeks", "in 8 months", "in 3 years" */
const spanWords = (days: number) => {
  const whole = Math.max(1, Math.round(days));
  if (whole === 1) {
    return 'in a day';
  }
  if (whole < 2 * DAYS.week) {
    return `in ${whole} days`;
  }
  if (whole < DAYS.year / 2) {
    return `in ${Math.round(whole / DAYS.week)} weeks`;
  }
  return whole < 2 * DAYS.year
    ? `in ${Math.round(whole / DAYS.month)} months`
    : `in ${Math.floor(whole / DAYS.year)} years`;
};

const datedTitle = (
  { date, facts, season }: Extract<MorningNews, { what: 'dated' }>,
  today: string,
) =>
  `${facts.title} ${season === 1 ? 'starts' : 'is back'} on ${dayWords(date, today)}`;

type Clock = Readonly<{ now: number; today: string; zone: string }>;

const morningLead = (news: MorningNews, clock: Clock): Words => {
  const { facts, season } = news;
  if (news.what === 'dated') {
    const { finished } = news;
    return {
      body:
        season === 1
          ? 'It’s on your Watchlist.'
          : finished
            ? `You finished Season ${finished.season} ${monthWords(finished.at, clock.now, clock.zone)}.`
            : `Season ${season} has a date.`,
      title: datedTitle(news, clock.today),
    };
  }
  const count = `${plural(news.episodes, 'episode')}${news.days === null ? '' : ` ${spanWords(news.days)}`}.`;
  if (news.over) {
    return { body: count, title: `You finished ${facts.title}` };
  }
  const { next } = news;
  const after = !next
    ? ''
    : next.date
      ? ` Season ${next.season} starts on ${dayWords(next.date, clock.today)}.`
      : ` We’ll tell you when Season ${next.season} has a date.`;
  return {
    body: `${count}${after}`,
    title: `You finished Season ${season} of ${facts.title}`,
  };
};

const morningName = (news: Extract<MorningNews, { what: 'finished' }>) =>
  news.over ? news.facts.title : `Season ${news.season} of ${news.facts.title}`;

/** What stands behind the one that leads, a sentence per kind */
const morningAlso = (
  news: ReadonlyArray<MorningNews>,
  today: string,
): string[] => {
  const finished = news.flatMap((item) =>
    item.what === 'finished' ? [morningName(item)] : [],
  );
  const dated = news.flatMap((item) =>
    item.what === 'dated' ? [datedTitle(item, today)] : [],
  );
  return [
    ...(finished.length > 0
      ? [`You also finished ${alsoList(finished)}.`]
      : []),
    ...(dated.length > 0 ? [`${alsoList(dated)}.`] : []),
  ];
};

const joined = (lead: Words, also: ReadonlyArray<string>): Words => ({
  body: [lead.body, ...also].join(' '),
  title: lead.title,
});

/** 9:00: the first one leads, the rest stand behind it */
export const morningWords = (
  [first, ...rest]: readonly [MorningNews, ...MorningNews[]],
  clock: Clock,
): Words => joined(morningLead(first, clock), morningAlso(rest, clock.today));

/** 18:00: with what waited since a morning (`waited`) at the end */
export const eveningWords = (
  [first, ...rest]: readonly [EveningNews, ...EveningNews[]],
  {
    clock,
    minutesLeft,
    waited,
  }: Readonly<{
    clock: Clock;
    minutesLeft: number | null;
    waited: ReadonlyArray<MorningNews>;
  }>,
): Words =>
  joined(eveningLead(first, clock.today, minutesLeft), [
    ...(rest.length > 0
      ? [`Also out: ${alsoList(rest.map(eveningName))}.`]
      : []),
    ...morningAlso(waited, clock.today),
  ]);
