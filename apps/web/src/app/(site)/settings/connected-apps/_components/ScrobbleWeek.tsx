'use client';

import type { RecentScrobble } from '@tvseri.es/schemas';
import {
  createContext,
  type MouseEvent,
  type ReactNode,
  use,
  useCallback,
  useMemo,
  useState,
} from 'react';
import {
  marksLabel,
  type WeekDay,
  weekOf,
} from '@/lib/connections/scrobbleWeek';
import { type AppBrand, brandOf } from '@/lib/connections/services';
import { localDay } from '@/lib/viewer/dayClock';
import { useLocalDay } from '@/lib/viewer/useLocalDay';
import RecentList from './RecentList';

type ScrobbleWeekValue = Readonly<{
  /** Whose marks these are: the labels and the list's colour */
  app: AppBrand;
  /** The seven days, or null until the browser knows its zone (hydration) */
  days: ReadonlyArray<WeekDay> | null;
  /** The pressed day's key, or null for the latest marks */
  selected: string | null;
  /** A day's button: presses its `data-day`, or lets go of it */
  toggle: (event: MouseEvent<HTMLButtonElement>) => void;
}>;

const ScrobbleWeekContext = createContext<ScrobbleWeekValue>({
  app: 'plex',
  days: null,
  selected: null,
  toggle: () => {},
});

const ScrobbleWeekMarks = createContext<
  Readonly<{ latest: number; marks: ReadonlyArray<RecentScrobble> }>
>({ latest: 0, marks: [] });

export const useScrobbleWeek = () => use(ScrobbleWeekContext);

/**
 * The Last scrobble card's week and the list under it share one choice: the
 * pressed day. `marks` are the app's marks newest first (the latest `latest`
 * of them, then the rest of the last 8 days); the days are counted in the
 * viewer's zone, so only after hydration.
 */
export function ScrobbleWeek({
  app,
  children,
  latest,
  marks,
}: Readonly<{
  app: AppBrand;
  children: ReactNode;
  /** How many of `marks` the list shows when no day is pressed */
  latest: number;
  marks: ReadonlyArray<RecentScrobble>;
}>) {
  const today = useLocalDay();
  const [selected, setSelected] = useState<string | null>(null);
  const days = useMemo(
    () => (today === null ? null : weekOf(marks, today)),
    [marks, today],
  );
  const toggle = useCallback((event: MouseEvent<HTMLButtonElement>) => {
    const day = event.currentTarget.dataset.day ?? null;
    setSelected((current) => (current === day ? null : day));
  }, []);
  const value = useMemo(
    () => ({ app, days, selected, toggle }),
    [app, days, selected, toggle],
  );
  const list = useMemo(() => ({ latest, marks }), [latest, marks]);
  return (
    <ScrobbleWeekContext value={value}>
      <ScrobbleWeekMarks value={list}>{children}</ScrobbleWeekMarks>
    </ScrobbleWeekContext>
  );
}

/** The list under the card: the pressed day's marks, else the latest */
export function WeekMarks() {
  const { app, days, selected } = useScrobbleWeek();
  const { latest, marks } = use(ScrobbleWeekMarks);
  // Once a day has been pressed, each list after it rises in (adjusted
  // while rendering, no effect); the first paint stays still
  const [pressed, setPressed] = useState(false);
  if (!pressed && selected !== null) {
    setPressed(true);
  }
  const day = selected ? days?.find(({ key }) => key === selected) : undefined;
  const shown = useMemo(
    () =>
      day
        ? marks.filter(({ watchedAt }) => localDay(watchedAt) === day.key)
        : marks.slice(0, latest),
    [day, latest, marks],
  );
  if (shown.length === 0) {
    return null;
  }
  const { name } = brandOf(app);
  const label = marksLabel(name, day ? day.label : null);
  // A new list for each choice, so its rows rise in anew
  return (
    <RecentList
      brand={app}
      key={selected ?? 'latest'}
      label={label}
      recent={shown}
      rise={pressed}
    />
  );
}
