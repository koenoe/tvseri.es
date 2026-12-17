import type { RecentScrobble } from '@tvseri.es/schemas';
import type { LastShow } from '@/lib/connections/lastShow';
import { scrobbleMarks } from '@/lib/connections/scrobbleWeek';
import type { AppBrand } from '@/lib/connections/services';
import LastScrobble from './LastScrobble';
import { ScrobbleWeek, WeekMarks } from './ScrobbleWeek';
import WeekBars from './WeekBars';

/**
 * `recent` is the app's newest marks (the spotlight is the first); `show` is
 * that mark's show, loaded by the card.
 */
export default function LiveActivity({
  app,
  heading,
  recent,
  show,
  week,
}: Readonly<{
  app: AppBrand;
  heading?: string;
  recent: ReadonlyArray<RecentScrobble>;
  show: LastShow;
  /** The last 8 days' marks */
  week: ReadonlyArray<RecentScrobble>;
}>) {
  const latest = recent[0];
  if (!latest) {
    return null;
  }
  const marks = scrobbleMarks(recent, week);
  const weekBars = <WeekBars />;
  return (
    <ScrobbleWeek app={app} latest={recent.length} marks={marks}>
      <LastScrobble
        episode={latest.episodeNumber}
        episodeTitle={latest.episodeTitle}
        heading={heading}
        season={latest.seasonNumber}
        show={show}
        watchedAt={latest.watchedAt}
        week={weekBars}
      />
      <WeekMarks />
    </ScrobbleWeek>
  );
}
