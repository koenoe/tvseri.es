import { formatRuntime, plural } from '@tvseri.es/utils';

import ProgressTrack from '@/components/ui/progress/ProgressTrack';

/** "▬▬▬ 8 episodes · 7h 10m" under a Season complete row (Out now): the episodes still to watch */
export default function SeasonCompleteLine({
  episodes,
  runtimeMinutes,
}: Readonly<{ episodes: number; runtimeMinutes: number | null }>) {
  const runtime = formatRuntime(runtimeMinutes);
  const count = plural(episodes, 'episode');
  // a season counts down as its episodes get marks (`liveOutNow`), and E01
  // may be watched already: the label says what's left, not "none watched"
  const label = `Whole season out, ${count} to watch`;
  return (
    <span className="flex items-center gap-4">
      <ProgressTrack
        aired={100}
        className="min-w-10 flex-1"
        label={label}
        watched={0}
      />
      <span className="shrink-0 whitespace-nowrap text-caption text-white/60 tabular-nums">
        <b className="font-medium text-white/80">{count}</b>
        {runtime ? ` · ${runtime}` : null}
      </span>
    </span>
  );
}
