import { formatGrouped } from '@tvseri.es/utils';
import type { ReactNode } from 'react';

import { CARD_PAD, CARD_SURFACE } from '@/components/ui/card/cardStyles';
import cn from '@/lib/cn';
import { SHOWS_WATCHED_LABEL } from '@/lib/profile/counts';

import {
  loadFirstMarkYear,
  loadRuntimeMinutes,
  loadSettingsCounts,
} from '../../_data/counts';
import { getSettingsViewer } from '../../_data/session';

const DASH = '–';

const STAT = cn('flex flex-col gap-1', CARD_SURFACE, CARD_PAD);

/** The four tiles' labels, in order: static, so the placeholder shows them */
export const STATS_LABELS = [
  'episodes',
  SHOWS_WATCHED_LABEL,
  'hours',
  'your first mark',
] as const;

/** One number and its label (the placeholder passes a bar for the number) */
export function Tile({
  label,
  value,
}: Readonly<{ label: string; value: ReactNode }>) {
  return (
    <div className={STAT}>
      <b className="text-numeral tabular-nums">{value}</b>
      <span className="text-meta text-white/60">{label}</span>
    </div>
  );
}

export const STATS_GRID = 'grid grid-cols-2 gap-4 md:grid-cols-4';

/**
 * The four numbers: episodes, watched series (finished, up to date or in
 * progress), hours and the year of your first mark. A number that didn't
 * load is a dash, so the others still show. Per user, never cached.
 */
export default async function DataStats() {
  const { id } = await getSettingsViewer();
  const [counts, minutes, firstYear] = await Promise.all([
    loadSettingsCounts(id),
    loadRuntimeMinutes(id),
    loadFirstMarkYear(id),
  ]);
  const { episodes, shows } = counts;
  const episodesValue = episodes === null ? DASH : formatGrouped(episodes);
  const showsValue = shows === null ? DASH : formatGrouped(shows);
  const hoursValue =
    minutes === null ? DASH : formatGrouped(Math.round(minutes / 60));
  const firstYearValue = firstYear === null ? DASH : String(firstYear);
  const values = [episodesValue, showsValue, hoursValue, firstYearValue];
  return (
    <div className={STATS_GRID}>
      {STATS_LABELS.map((label, index) => (
        <Tile key={label} label={label} value={values[index]} />
      ))}
    </div>
  );
}
