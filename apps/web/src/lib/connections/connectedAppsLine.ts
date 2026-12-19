import {
  CONNECTION_SERVICES,
  type ConnectionService,
  type ConnectionStatus,
  type WebhookStatus,
} from '@tvseri.es/schemas';
import { firstSyncWords } from '@/lib/connections/passWords';
import { type PlexState, plexStateOf } from '@/lib/connections/plexState';
import { type AppBrand, connectedService } from '@/lib/connections/services';
import { syncStopped } from '@/lib/connections/syncState';
import { lowerFirst } from '@/lib/format/text';

const PLEX_WORD: Readonly<Record<Exclude<PlexState, 'none'>, string>> = {
  broken: 'not working',
  on: 'receiving',
  paused: 'paused',
  wait: 'waiting',
};

/** The words for one app, the same in the Settings menu and the header */
export const plexWord = (state: PlexState): string =>
  state === 'none' ? 'not connected' : PLEX_WORD[state];

/** One connected app in the summary: its name, its words, and whether it needs the viewer */
type AppLine = Readonly<{ broken: boolean; name: string; words: string }>;

/** What a line reads of a service: the link, the service's answer, the runs */
type LinkFacts = Pick<
  ConnectionStatus,
  'connected' | 'lastSyncedAt' | 'profileName' | 'status' | 'sync'
>;

function serviceLine(name: string, status: LinkFacts): AppLine {
  if (status.status === 'signed-out') {
    return { broken: true, name, words: `${name} signed out` };
  }
  if (syncStopped(status.sync)) {
    return {
      broken: true,
      name,
      words:
        status.sync?.error === 'profile-changed'
          ? `${name} needs you`
          : `${name} sync stopped`,
    };
  }
  if (status.lastSyncedAt !== null) {
    return { broken: false, name, words: `${name} connected` };
  }
  return {
    broken: false,
    name,
    words: `${name} · ${lowerFirst(firstSyncWords(status.sync))}`,
  };
}

/**
 * Each service's status (or its summary, as the native app's answer reads
 * them all at once); a service that didn't answer is null or absent
 */
export type ServiceStatuses = Readonly<
  Partial<Record<ConnectionService, LinkFacts | null>>
>;

/** The services in their own fixed order, then Plex */
function appLines(
  plex: WebhookStatus | null,
  services: ServiceStatuses,
): ReadonlyArray<AppLine> {
  const lines: AppLine[] = [];
  for (const id of CONNECTION_SERVICES) {
    const status = services[id];
    if (status?.connected) {
      lines.push(serviceLine(connectedService(id).name, status));
    }
  }
  if (plex?.connected) {
    const state = plexStateOf(plex);
    lines.push({
      broken: state === 'broken',
      name: 'Plex',
      words: `Plex ${plexWord(state)}`,
    });
  }
  return lines;
}

/**
 * Every connected app, for the placeholder's hint (`PassesHint`); null while
 * one didn't answer, as the count would be a guess
 */
export function connectedAppIds(
  plex: WebhookStatus | null,
  services: ServiceStatuses,
): ReadonlyArray<AppBrand> | null {
  if (!plex || CONNECTION_SERVICES.some((id) => !services[id])) {
    return null;
  }
  return [
    ...CONNECTION_SERVICES.filter((id) => services[id]?.connected),
    ...(plex.connected ? (['plex'] as const) : []),
  ];
}

/**
 * The Connected apps summary for the Settings menu and header. `broken`
 * outranks the count: what needs the viewer comes first.
 */
export type ConnectedAppsSummary =
  | Readonly<{ kind: 'none' }>
  | Readonly<{ kind: 'one'; words: string }>
  | Readonly<{ kind: 'two'; names: readonly [string, string] }>
  | Readonly<{ count: number; kind: 'count' }>
  | Readonly<{ kind: 'broken'; more: number; words: string }>;

export function connectedAppsSummary(
  plex: WebhookStatus | null,
  services: ServiceStatuses,
): ConnectedAppsSummary {
  const lines = appLines(plex, services);
  const broken = lines.filter((line) => line.broken);
  const [first] = broken;
  if (first) {
    return { kind: 'broken', more: broken.length - 1, words: first.words };
  }
  const [only, second] = lines;
  if (lines.length === 1 && only) {
    return { kind: 'one', words: only.words };
  }
  if (lines.length === 2 && only && second) {
    return { kind: 'two', names: [only.name, second.name] };
  }
  return lines.length === 0
    ? { kind: 'none' }
    : { count: lines.length, kind: 'count' };
}

/** The summary in words; `none` invites ("Netflix, Prime Video and more") */
export function connectedAppsText(summary: ConnectedAppsSummary): string {
  switch (summary.kind) {
    case 'none':
      return connectableAppsLine();
    case 'one':
      return summary.words;
    case 'two':
      return `${summary.names.join(', ')} connected`;
    case 'count':
      return `${summary.count} apps connected`;
    case 'broken':
      return summary.more > 0
        ? `${summary.words} · +${summary.more} more`
        : summary.words;
  }
}

/**
 * Where the summary ends with a moment: Plex alone and receiving, "Plex
 * receiving · 21:14 today", worded on the viewer's clock after `prefix`
 * (`formatMoment`'s `time-first`). Null for any other summary.
 */
export function connectedAppsMoment(
  summary: ConnectedAppsSummary,
  plex: WebhookStatus | null,
): Readonly<{ at: number; prefix: string }> | null {
  return summary.kind === 'one' &&
    plex?.connected &&
    plexStateOf(plex) === 'on' &&
    plex.lastReceivedAt !== null
    ? { at: plex.lastReceivedAt, prefix: 'Plex receiving · ' }
    : null;
}

/** "Netflix, Prime Video and more" past two names, in the page's order */
export function connectableAppsLine(): string {
  const names = [
    ...CONNECTION_SERVICES.map((id) => connectedService(id).name),
    'Plex',
  ];
  return names.length > 2
    ? `${names.slice(0, 2).join(', ')} and more`
    : new Intl.ListFormat('en-GB', { type: 'disjunction' }).format(names);
}
