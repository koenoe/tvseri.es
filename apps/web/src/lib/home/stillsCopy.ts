import { episodeCode, shortCode } from '@tvseri.es/schemas';
import { plural } from '@tvseri.es/utils';

import { formatDay } from '@/lib/format/datePattern';

/** Keeps "10 episodes" and "June 2023" whole when the headline wraps */
const NBSP = '\u00a0';

/** The headline's facts: "10 episodes, June 2023" (either part may be missing) */
export function seasonFacts({
  airDate,
  numberOfEpisodes,
}: Readonly<{ airDate: string; numberOfEpisodes: number }>) {
  const episodes =
    numberOfEpisodes > 0
      ? plural(numberOfEpisodes, 'episode').replace(' ', NBSP)
      : '';
  const month = airDate
    ? formatDay(airDate.slice(0, 10), `MMMM${NBSP}yyyy`)
    : '';
  return [episodes, month].filter(Boolean).join(', ');
}

/** A still's link name: "The Bear S02E01 Beef" */
export function stillLabel({
  episodeNumber,
  seasonNumber,
  seriesTitle,
  title,
}: Readonly<{
  episodeNumber: number;
  seasonNumber: number;
  seriesTitle: string;
  title: string;
}>) {
  const code = episodeCode({ episodeNumber, seasonNumber });
  return [seriesTitle, code, title].filter(Boolean).join(' ');
}

/** The most stills the card draws (the API sends 6 to 12) */
export const STILLS_MAX = 12;

/** The headline after the series' title: "season 6 in stills" */
export const seasonInStills = (seasonNumber: number) =>
  `season ${seasonNumber} in stills`;

export type SeasonStill = Readonly<{
  /** "E01" */
  code: string;
  episodeNumber: number;
  image: string;
  /** The link's name: "The Bear S02E01 Beef" */
  label: string;
}>;

/** The stills the card draws, in order, each with its code and link name */
export function seasonStills({
  seasonNumber,
  seriesTitle,
  stills,
}: Readonly<{
  seasonNumber: number;
  seriesTitle: string;
  stills: ReadonlyArray<
    Readonly<{ episodeNumber: number; image: string; title: string }>
  >;
}>): ReadonlyArray<SeasonStill> {
  return stills.slice(0, STILLS_MAX).map((still) => ({
    code: shortCode(still.episodeNumber),
    episodeNumber: still.episodeNumber,
    image: still.image,
    label: stillLabel({
      episodeNumber: still.episodeNumber,
      seasonNumber,
      seriesTitle,
      title: still.title,
    }),
  }));
}
