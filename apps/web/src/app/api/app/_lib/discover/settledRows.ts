import type { PlannedRow } from '@/app/(site)/_discover/landing/neverRepeat';

type WithId = Readonly<{ id: number }>;

/**
 * A planned row's shows (or one tab's) with the drops of every switch above
 * it settled on the server. The web leaves out what the pressed tab draws,
 * in the browser (`visibleShows`); the app's answer is one list, so it
 * leaves out what any tab draws: whichever tab the app presses, a row never
 * repeats a series above it. The web's own rule for a row under two
 * switches (`neverRepeat`), applied under one too.
 */
export function settledShows<T extends WithId>(
  plan: PlannedRow<T>,
  tab?: string,
): ReadonlyArray<T> {
  const dropped = new Set(
    Object.values(plan.drops).flatMap((byTab) => Object.values(byTab).flat()),
  );
  const list =
    plan.kind === 'shows' ? plan.shows : (plan.tabs[tab ?? ''] ?? []);
  return list.filter((show) => !dropped.has(show.id)).slice(0, plan.limit);
}
