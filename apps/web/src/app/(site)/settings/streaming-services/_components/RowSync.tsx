'use client';

import {
  type ConnectionService,
  isManualSync,
  type WatchProvider,
} from '@tvseri.es/schemas';
import {
  connectionServiceOf,
  countryInSentence,
  isPlexProvider,
  pickedServiceOf,
  regionName,
} from '@tvseri.es/utils';
import Link from 'next/link';
import {
  createContext,
  type MouseEvent,
  type ReactNode,
  Suspense,
  use,
  useMemo,
} from 'react';
import AppStatus from '@/components/connections/AppStatus';
import LocalMoment from '@/components/connections/LocalMoment';
import CrossFade from '@/components/motion/CrossFade';
import { SWAP_ARRIVE } from '@/components/motion/swap';
import ButtonLink from '@/components/ui/button/ButtonLink';
import { HIT_Y } from '@/components/ui/button/hitArea';
import { ButtonFace } from '@/components/ui/ghost/ghosts';
import {
  closeGlyph,
  externalGlyph,
  plugGlyph,
} from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';
import { SM_BUTTON } from '@/lib/connections/appButtons';
import type { StatusDot } from '@/lib/connections/appState';
import type { BrowserSupport } from '@/lib/extension/browserSupport';
import useExtension from '@/lib/extension/useExtension';
import {
  type RowSyncFacts,
  type RowSyncKey,
  type RowSyncTone,
  rowSyncLine,
} from '../../_lib/rowSync';

/**
 * What a row links to in Connected apps: its service, or the media server for
 * TMDB's Plex. A plan of a service (Netflix with Ads) is its own pick: a
 * plain row, as the API lets a save remove it while the service syncs
 */
export const rowSyncKeyOf = (provider: WatchProvider): RowSyncKey | null => {
  const service = pickedServiceOf(provider);
  if (service) {
    return service;
  }
  return isPlexProvider(provider) ? 'plex' : null;
};

type RowSync = Readonly<{
  /** Whether this browser can run the extension (from the request) */
  browser: BrowserSupport;
  /** The connectable services' lines, streamed after the list */
  facts: Promise<RowSyncFacts>;
  /** Whether Where to watch can show the service in the region */
  inRegion: (service: RowSyncKey) => boolean;
  /** The region as a sentence names it: "the Netherlands" */
  place: string;
}>;

const RowSyncContext = createContext<RowSync | null>(null);

const useRowSync = (): RowSync => {
  const value = use(RowSyncContext);
  if (!value) {
    throw new Error('Wrap Your services in <RowSyncProvider>');
  }
  return value;
};

/**
 * What every row of a service that can sync reads: its line and action, from
 * the statuses Connected apps reads, against the region's services
 */
export function RowSyncProvider({
  browser,
  children,
  facts,
  providers,
  region,
}: Readonly<{
  browser: BrowserSupport;
  children: ReactNode;
  facts: Promise<RowSyncFacts>;
  providers: ReadonlyArray<WatchProvider>;
  region: string;
}>) {
  const value = useMemo<RowSync>(() => {
    // Which sync account the region lists: Where to watch shows Netflix
    // under its plan with ads too
    const listed = new Set(providers.map(connectionServiceOf));
    return {
      browser,
      facts,
      // Plex's row is the member's own pick: it needs no region to show it
      inRegion: (service) => service === 'plex' || listed.has(service),
      place: countryInSentence(regionName(region)),
    };
  }, [browser, facts, providers, region]);
  return <RowSyncContext value={value}>{children}</RowSyncContext>;
}

const DOT: Readonly<Record<RowSyncTone, StatusDot>> = {
  paused: 'paused',
  problem: 'none',
  quiet: 'none',
  syncing: 'receiving',
  waiting: 'wait',
};

/** The line's box while the statuses stream: the line's own height, a bar in it */
const LINE_GHOST = (
  <span aria-hidden="true" className="flex h-5 animate-ghost items-center">
    <span className={cn('h-2.5 w-24 rounded-4', GHOST_FILL)} />
  </span>
);

/** "Manual sync · last synced Oct 2 · not on Where to watch in …" */
function LineWords({
  line,
  service,
}: Readonly<{
  line: ReturnType<typeof rowSyncLine>;
  service: RowSyncKey;
}>) {
  const { at, tail, tone, words } = line;
  return (
    <span className={SWAP_ARRIVE}>
      <CrossFade swapKey={`${words}${tail}`}>
        <AppStatus
          brand={service}
          dot={DOT[tone]}
          size="row"
          tone={tone === 'problem' ? 'danger' : 'quiet'}
        >
          {words}
          {at === undefined ? null : <LocalMoment at={at} style="day" />}
          {tail}
        </AppStatus>
      </CrossFade>
    </span>
  );
}

/**
 * A manual-sync service syncs through the extension: while this browser's
 * extension is too old for that, the row says so, as the open card does
 */
function ManualLine({
  line,
  service,
}: Readonly<{
  line: ReturnType<typeof rowSyncLine>;
  service: ConnectionService;
}>) {
  const { browser } = useRowSync();
  const { check } = useExtension(service, true, browser);
  const shown =
    check === 'outdated' && line.tone !== 'problem'
      ? { tail: '', tone: line.tone, words: 'Update the extension' }
      : line;
  return <LineWords line={shown} service={service} />;
}

function Line({ service }: Readonly<{ service: RowSyncKey }>) {
  const { facts, inRegion, place } = useRowSync();
  const fact = use(facts)[service];
  if (!fact?.linked) {
    return null;
  }
  const line = rowSyncLine(fact, inRegion(service), place);
  return service !== 'plex' && isManualSync(service) ? (
    <ManualLine line={line} service={service} />
  ) : (
    <LineWords line={line} service={service} />
  );
}

/**
 * A connected service's state under its name ("Syncing · Robin", "Signed
 * out · reconnect"), streamed into the row once the list has painted
 */
export function RowSyncLine({ service }: Readonly<{ service: RowSyncKey }>) {
  return (
    <Suspense fallback={LINE_GHOST}>
      <Line service={service} />
    </Suspense>
  );
}

const ICON_ACTION =
  'flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-10 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white max-md:size-11';
const REMOVE_CLASS = cn(
  ICON_ACTION,
  'text-white/60 hover:bg-white/8 hover:text-white',
);
/** ↗ is a way somewhere, not a removal: filled, as the board's open control */
const MANAGE_CLASS = cn(ICON_ACTION, 'bg-white/8 text-white hover:bg-white/16');
/**
 * The cards' small pill (Open), reaching 44px tall in the row; on a phone the
 * plug alone, a 44px circle beside ×, so the name keeps its room
 */
const CONNECT_CLASS = cn(
  SM_BUTTON,
  HIT_Y[6],
  'max-md:size-11 max-md:justify-center max-md:px-0! max-md:after:hidden',
);
/**
 * The space the row's action takes while it streams: the widest it can be
 * (Connect to sync and ×), built unseen from the same pieces, so the name's
 * column never narrows when it arrives; a narrower one only gives it room
 */
const ACTION_GHOST = (
  <>
    <ButtonFace
      className={cn(CONNECT_CLASS, 'invisible')}
      icon={plugGlyph}
      size="md"
      variant="tonal"
    >
      <span className="truncate max-md:sr-only">Connect to sync</span>
    </ButtonFace>
    <span aria-hidden="true" className={cn(REMOVE_CLASS, 'invisible')} />
  </>
);

const appHref = (service: RowSyncKey) =>
  `/settings/connected-apps?app=${service}`;

type ActionProps = Readonly<{
  name: string;
  onRemove: (event: MouseEvent<HTMLElement>) => void;
}>;

function RemoveButton({ name, onRemove }: ActionProps) {
  const label = `Remove ${name}`;
  return (
    <button
      aria-label={label}
      className={REMOVE_CLASS}
      data-row-action=""
      onClick={onRemove}
      title={label}
      type="button"
    >
      <Icon glyph={closeGlyph} size={16} />
    </button>
  );
}

function SyncAction({
  name,
  onRemove,
  service,
}: ActionProps & Readonly<{ service: RowSyncKey }>) {
  const fact = use(useRowSync().facts)[service];
  const href = appHref(service);
  if (fact?.linked) {
    // Connected: it stays while it syncs; its card is where that changes
    const label = `Manage ${name} in Connected apps`;
    const manage = (
      <Link
        aria-label={label}
        className={MANAGE_CLASS}
        data-row-action=""
        href={href}
        title={label}
      >
        <Icon glyph={externalGlyph} size={16} />
      </Link>
    );
    // Plex's row is its free catalogue, not the media server: ↗ to the
    // card, and × stays
    return service === 'plex' ? (
      <>
        {manage}
        <RemoveButton name={name} onRemove={onRemove} />
      </>
    ) : (
      manage
    );
  }
  // Not linked (or its status didn't load): removable, as any service
  // Its name starts with the pill's words, so speech input can say them
  // (WCAG 2.5.3); the service follows for a screen reader's list of links
  const connect = fact ? (
    <ButtonLink
      className={CONNECT_CLASS}
      href={href}
      icon={plugGlyph}
      variant="tonal"
    >
      <span className="truncate max-md:sr-only">
        Connect to sync <span className="sr-only">for {name}</span>
      </span>
    </ButtonLink>
  ) : null;
  return (
    <>
      {connect}
      <RemoveButton name={name} onRemove={onRemove} />
    </>
  );
}

/**
 * Held as a blank until the statuses arrive, so no × shows that would turn out
 * not to be there.
 */
export function RowAction({
  name,
  onRemove,
  service,
}: ActionProps & Readonly<{ service: RowSyncKey | null }>) {
  if (!service) {
    return <RemoveButton name={name} onRemove={onRemove} />;
  }
  return (
    <Suspense fallback={ACTION_GHOST}>
      <SyncAction name={name} onRemove={onRemove} service={service} />
    </Suspense>
  );
}
