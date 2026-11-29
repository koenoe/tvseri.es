import { plural } from '@tvseri.es/utils';
import { Suspense } from 'react';
import {
  calendarGlyph,
  eyeGlyph,
  showGlyph,
  wifiGlyph,
} from '@/components/ui/icon/glyphs';
import MetaItem from '@/components/ui/meta/MetaItem';
import MetaRow from '@/components/ui/meta/MetaRow';
import { SHOWS_WATCHED_LABEL } from '@/lib/profile/counts';
import { memberSince } from '@/lib/profile/memberSince';
import { loadConnectionStatuses } from '../_data/connections';
import { loadSettingsCounts } from '../_data/counts';
import { loadPlexStatus } from '../_data/plex';
import { getSettingsSessionOrNull, getSettingsViewer } from '../_data/session';
import {
  connectedAppsSummary,
  connectedAppsText,
  plexWord,
} from '../_lib/connectedAppsLine';
import { plexStateOf } from '../_lib/plexState';
import LineSkeleton, { FailedLine } from './LineSkeleton';

async function Handle() {
  const session = await getSettingsSessionOrNull();
  return session ? session.user.username : <FailedLine className="w-48" />;
}

/** One item per connected app; Plex's own state when none is */
async function AppItems() {
  const { accessToken } = await getSettingsViewer();
  const [plex, services] = await Promise.all([
    loadPlexStatus(accessToken),
    loadConnectionStatuses(accessToken),
  ]);
  const summary = connectedAppsSummary(plex, services);
  // Nothing connected keeps Plex's own word
  if (summary.kind === 'none') {
    return plex ? (
      <MetaItem icon={wifiGlyph}>Plex {plexWord(plexStateOf(plex))}</MetaItem>
    ) : null;
  }
  return <MetaItem icon={wifiGlyph}>{connectedAppsText(summary)}</MetaItem>;
}

async function HeroMeta() {
  const [session, counts] = await Promise.all([
    getSettingsSessionOrNull(),
    getSettingsViewer().then(({ id }) => loadSettingsCounts(id)),
  ]);
  if (!session) {
    return (
      <div className="h-5">
        <FailedLine className="w-80" />
      </div>
    );
  }
  const since = memberSince(session.user.createdAt, Date.now());
  return (
    <MetaRow className="gap-x-4 gap-y-2 text-white/80 max-md:gap-x-3 max-md:text-white/60">
      {since ? (
        <MetaItem className="max-md:hidden" icon={calendarGlyph}>
          Member since {since}
        </MetaItem>
      ) : null}
      {counts.episodes !== null ? (
        <MetaItem active icon={eyeGlyph}>
          {plural(counts.episodes, 'episode')}
        </MetaItem>
      ) : null}
      {counts.shows !== null ? (
        <MetaItem icon={showGlyph}>
          {plural(counts.shows, SHOWS_WATCHED_LABEL, SHOWS_WATCHED_LABEL)}
        </MetaItem>
      ) : null}
      <span className="contents max-md:hidden">
        <AppItems />
      </span>
    </MetaRow>
  );
}

/**
 * The typographic header: the overline, @handle in display and a meta row.
 * No backdrop.
 */
export default function SettingsHero() {
  return (
    <header className="flex flex-col gap-2 md:gap-2">
      <span className="text-overline text-white/60 uppercase">Settings</span>
      <h1 className="font-display text-display">
        {/* contrast-exempt: the @ mark */}
        <span className="mr-0.5 align-[0.214em] text-white/40">@</span>
        <Suspense fallback={<LineSkeleton className="w-48" />}>
          <Handle />
        </Suspense>
      </h1>
      <Suspense
        fallback={
          <div className="h-5">
            <LineSkeleton className="w-80" />
          </div>
        }
      >
        <HeroMeta />
      </Suspense>
    </header>
  );
}
