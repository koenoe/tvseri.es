import {
  ConnectionLinkReplySchema,
  type ConnectionService,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

/**
 * Talking to the extension from the page (its `externally_connectable` lets
 * in only www.tvseri.es, or localhost:3000 for the dev copy). `link` doesn't
 * link: the extension opens its popup with the code filled in, the viewer
 * confirms there, and the card's poll sees the link land.
 */

/**
 * The ids the site asks, in turn: the Chrome Web Store's first, then the
 * hand-loaded build's (its manifest's key fixes it), which the localhost dev
 * copy and older installs from a zip still carry
 */
export const EXTENSION_IDS: ReadonlyArray<string> = [
  'gnejijlljabmdidklojkipaflnpameok',
  'midgpplaihphccejepaigffjjlbcjkmc',
];

/** Where every Add to Chrome goes, in a new tab */
export const EXTENSION_STORE_URL =
  'https://chromewebstore.google.com/detail/gnejijlljabmdidklojkipaflnpameok';

/** `outdated`: installed, but from before the service was added */
export type ExtensionCheck =
  | 'checking'
  | 'unsupported'
  | 'missing'
  | 'outdated'
  | 'present';

type SendMessage = (
  extensionId: string,
  message: unknown,
  reply: (answer: unknown) => void,
) => void;

/** Typed by hand, as far as the page uses it: no dependency */
export type ChromeRuntime = Readonly<{
  lastError?: unknown;
  sendMessage: SendMessage;
}>;

/** Only Chromium has one, and only with an extension that lets the page in */
export const readRuntime = (): ChromeRuntime | null => {
  const chrome = (
    globalThis as { chrome?: { runtime?: Partial<ChromeRuntime> } }
  ).chrome;
  const runtime = chrome?.runtime;
  return typeof runtime?.sendMessage === 'function'
    ? (runtime as ChromeRuntime)
    : null;
};

/** A ping is instant when installed; past this, it isn't */
const PING_TIMEOUT_MS = 1500;
/** A build from before the consent screen calls tvseri.es before it answers */
const LINK_TIMEOUT_MS = 20_000;

/**
 * `undefined` for no answer: Chrome sets `lastError`, or throws for an id it
 * can't reach.
 */
function ask(
  runtime: ChromeRuntime,
  extensionId: string,
  message: unknown,
  timeoutMs: number,
): Promise<unknown> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(undefined), timeoutMs);
    const settle = (answer: unknown) => {
      clearTimeout(timer);
      resolve(answer);
    };
    try {
      runtime.sendMessage(extensionId, message, (answer) => {
        // Reading lastError also keeps Chrome from logging it as unchecked
        settle(runtime.lastError ? undefined : answer);
      });
    } catch {
      settle(undefined);
    }
  });
}

const PingReplySchema = v.object({
  installed: v.literal(true),
  services: v.array(v.string()),
  version: v.string(),
});

export type ExtensionFound = Readonly<{
  id: string;
  services: ReadonlyArray<string>;
  version: string;
}>;

/** The installed extension (the first id that answers), or null. */
export async function pingExtension(
  runtime: ChromeRuntime | null,
): Promise<ExtensionFound | null> {
  if (!runtime) {
    return null;
  }
  for (const id of EXTENSION_IDS) {
    const parsed = v.safeParse(
      PingReplySchema,
      await ask(runtime, id, { type: 'ping' }, PING_TIMEOUT_MS),
    );
    if (parsed.success) {
      const { services, version } = parsed.output;
      return { id, services, version };
    }
  }
  return null;
}

/**
 * `pending-consent`, or the link's own reply: the API's, or the extension's
 * own reasons it had no session to send (`no-profile`: signed in, but on
 * the profile picker; `site-not-loaded`: the service's site didn't load).
 * Not part of the API's contract, so kept here.
 */
const ExtensionLinkReplySchema = v.union([
  v.object({ ok: v.literal(false), reason: v.literal('pending-consent') }),
  v.object({
    ok: v.literal(false),
    reason: v.picklist(['no-profile', 'site-not-loaded']),
  }),
  ConnectionLinkReplySchema,
]);
type ExtensionLinkReply = v.InferOutput<typeof ExtensionLinkReplySchema>;

/** Null on no answer, which isn't a failure: the card's poll sees the link land */
export async function sendLinkCode(
  runtime: ChromeRuntime,
  extensionId: string,
  code: string,
  service: ConnectionService,
): Promise<ExtensionLinkReply | null> {
  const parsed = v.safeParse(
    ExtensionLinkReplySchema,
    await ask(
      runtime,
      extensionId,
      { code, service, type: 'link' },
      LINK_TIMEOUT_MS,
    ),
  );
  return parsed.success ? parsed.output : null;
}

/**
 * The site's Cancel, passed on: the extension drops the request it holds
 * (its popup closes). `expired`: the code ran out instead, so the popup
 * (0.5.3 on) goes back to its list and says so; older builds ignore it.
 */
export async function cancelLinkCode(
  runtime: ChromeRuntime,
  extensionId: string,
  code: string,
  expired = false,
): Promise<void> {
  const message = expired
    ? { code, expired: true, type: 'cancel' }
    : { code, type: 'cancel' };
  await ask(runtime, extensionId, message, PING_TIMEOUT_MS);
}

/** Every reason a link can fail: the API's, and the extension's own */
const LINK_FAILURES = [
  'bad-code',
  'no-profile',
  'rate-limited',
  'signed-out',
  'site-not-loaded',
  'test-read-failed',
  'unavailable',
] as const satisfies ReadonlyArray<LinkFailure>;

/**
 * What the extension (0.5.3 on) is doing with a code it was handed: its
 * `REQUEST_PHASES` (`apps/extension/consent.js`), mirrored here as the web
 * never imports the extension (a test checks they match)
 */
export const REQUEST_PHASES = [
  'waiting',
  'open',
  'sending',
  'failed',
  'linked',
  'declined',
  'replaced',
  'gone',
] as const;
type RequestPhase = (typeof REQUEST_PHASES)[number];

/**
 * The extension's word on a code, as the card reads it: a phase, and with
 * `failed` the reason when it is one the site knows (null: say it
 * generically)
 */
export type RequestState =
  | Readonly<{ state: Exclude<RequestPhase, 'failed'> }>
  | Readonly<{ reason: LinkFailure | null; state: 'failed' }>;

/**
 * `request-state`'s answer on the wire: `state`, the three-way answer every
 * build gives (`waiting` while it holds the code, `declined`, else `gone`);
 * from 0.5.3 also `phase` and, with `failed`, `reason` (an open string)
 */
const RequestAnswerSchema = v.object({
  phase: v.optional(v.string()),
  reason: v.optional(v.string()),
  state: v.optional(v.picklist(['declined', 'gone', 'waiting'])),
});

const isPhase = (value: string | undefined): value is RequestPhase =>
  REQUEST_PHASES.some((phase) => phase === value);

const isLinkFailure = (value: string | undefined): value is LinkFailure =>
  LINK_FAILURES.some((reason) => reason === value);

/**
 * The one adapter for the extension's word on a code: its `phase` where it
 * gives one this site knows, else its three-way `state` (0.5.2 and older,
 * or a phase newer than this site). Null when it can't say at all, which
 * the card reads as "ask the server".
 */
function requestStateOf(answer: unknown): RequestState | null {
  const parsed = v.safeParse(RequestAnswerSchema, answer);
  if (!parsed.success) {
    return null;
  }
  const { phase, reason, state } = parsed.output;
  if (!isPhase(phase)) {
    return state ? { state } : null;
  }
  if (phase === 'failed') {
    return { reason: isLinkFailure(reason) ? reason : null, state: 'failed' };
  }
  return { state: phase };
}

export async function readRequestState(
  runtime: ChromeRuntime,
  extensionId: string,
  code: string,
): Promise<RequestState | null> {
  return requestStateOf(
    await ask(
      runtime,
      extensionId,
      { code, type: 'request-state' },
      PING_TIMEOUT_MS,
    ),
  );
}

export type LinkFailure = Exclude<
  Extract<ExtensionLinkReply, { ok: false }>['reason'],
  'pending-consent'
>;

/** Kept word for word with `apps/extension/popup.js` (a test checks) */
export const linkFailureText = ({
  name,
  site,
}: Readonly<{ name: string; site: string }>): Readonly<
  Record<LinkFailure, string>
> => ({
  'bad-code':
    'That code isn’t valid, or it expired. Get a new one on tvseri.es.',
  'no-profile': `Pick a profile on ${name}, then try again.`,
  'rate-limited': 'Too many tries. Try again later.',
  'signed-out': `This browser isn’t signed in to ${name}. Sign in on ${site}, then try again.`,
  'site-not-loaded': `${name} didn’t load. Open ${site} in this browser, then try again.`,
  'test-read-failed': `${name} didn’t answer the check. Try again in a moment.`,
  unavailable: 'tvseri.es couldn’t be reached. Try again shortly.',
});
