import { seasonCode } from '@tvseri.es/schemas';

/** "Season 9 premieres Wednesday January 6", with the day as the caller words it */
export const seasonPremieresText = (season: number, day: string) =>
  `Season ${season} premieres ${day}`;

/** "S09 Wed Jan 6": a season's premiere as one fact of a line */
export const seasonPremiereFact = (season: number, day: string) =>
  `${seasonCode(season)} ${day}`;
