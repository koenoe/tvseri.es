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

/** The site's Cancel, passed on: the extension drops the request it holds */
export async function cancelLinkCode(
  runtime: ChromeRuntime,
  extensionId: string,
  code: string,
): Promise<void> {
  await ask(runtime, extensionId, { code, type: 'cancel' }, PING_TIMEOUT_MS);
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
 * The extension's word on a code it was handed (`request-state`), the one
 * place its shape is read. Every build says `waiting` (it holds the code),
 * `declined` (Cancel in its popup) or `gone` (linked, expired, replaced or
 * unknown); from 0.5.3 it also says `open` (its popup shows the code),
 * `sending` (Continue pressed), `linked`, `replaced` (a newer request took
 * its place) and `failed` with the reason.
 */
const RequestStateSchema = v.union([
  v.object({
    state: v.picklist([
      'declined',
      'gone',
      'linked',
      'open',
      'replaced',
      'sending',
      'waiting',
    ]),
  }),
  v.object({ reason: v.picklist(LINK_FAILURES), state: v.literal('failed') }),
]);
export type RequestState = v.InferOutput<typeof RequestStateSchema>;

/**
 * Null when the extension can't say: no answer, or one this site doesn't
 * know (an older build, a newer word), which the card reads as "ask the
 * server".
 */
export async function readRequestState(
  runtime: ChromeRuntime,
  extensionId: string,
  code: string,
): Promise<RequestState | null> {
  const parsed = v.safeParse(
    RequestStateSchema,
    await ask(
      runtime,
      extensionId,
      { code, type: 'request-state' },
      PING_TIMEOUT_MS,
    ),
  );
  return parsed.success ? parsed.output : null;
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
