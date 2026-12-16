import * as v from 'valibot';

import { ConnectionServiceSchema } from '../connection-service';
import {
  ConnectionCookieSchema,
  ConnectionStorageSchema,
} from '../connections';

/**
 * Connected apps in the native app: the web's page (`settings/connected-apps`)
 * decided on the server and handed over worded, so a change to a rule or a
 * word is the server's alone. Strict, like every app answer. Moments ride as
 * instants: the app words them by `contract/rules/relative-date`.
 */

const ColourSchema = v.pipe(v.string(), v.regex(/^#[0-9a-f]{6}$/i));

/** A closed card's pill: only what its status line doesn't say */
export const AppConnectionPillSchema = v.strictObject({
  /** `connected`: the brand's fill; `warning`: the member should look */
  tone: v.picklist(['connected', 'warning']),
  word: v.string(),
});

/** A service's card (`ServicePanel` on the web) */
export const AppConnectionCardSchema = v.strictObject({
  /** The brand's colours (`ConnectedService.colours`) */
  colours: v.strictObject({
    brand: ColourSchema,
    ground: ColourSchema,
    pill: v.strictObject({ fill: ColourSchema, ink: ColourSchema }),
  }),
  /** Connect's label ("Connect", "Connect again"); null while connected and well */
  connect: v.nullable(v.string()),
  id: ConnectionServiceSchema,
  /** TMDB's logo, as Settings' services carry it */
  logo: v.string(),
  name: v.string(),
  pill: v.nullable(AppConnectionPillSchema),
  /** The profile the sync reads, where the service has them */
  profile: v.nullable(v.strictObject({ name: v.string(), title: v.string() })),
  /** Above the connected body once the service signed the session out */
  reconnect: v.nullable(v.string()),
  /** What the card shows: not connected, live, waiting for its first sync, or signed out by the service */
  state: v.picklist(['none', 'on', 'signed-out', 'wait']),
  /** The status line under the name */
  status: v.strictObject({
    /** The last sync, worded after `text` on the app's clock; null for none */
    at: v.nullable(v.number()),
    /** White while it syncs as it should; quiet otherwise */
    strong: v.boolean(),
    text: v.string(),
  }),
  /** The setup steps while not connected */
  steps: v.array(v.string()),
});

/** `GET /api/app/me/connections`: the page, in the cards' order */
export const AppConnectedAppsSchema = v.strictObject({
  cards: v.array(AppConnectionCardSchema),
  lede: v.string(),
  /** Where "More you can connect" starts: the first card under it; the count when none is */
  more: v.pipe(v.number(), v.integer(), v.minValue(0)),
  /** The card that opens on arrival: the first one the member has to act on; null when none */
  opens: v.nullable(ConnectionServiceSchema),
  /** The Settings row's line ("Netflix connected"); null when nothing is connected */
  summary: v.nullable(v.string()),
  words: v.strictObject({
    /** Disconnect, and the question it asks first */
    disconnect: v.strictObject({
      confirm: v.string(),
      label: v.string(),
      message: v.string(),
    }),
    /** The heading over the services the member doesn't have */
    more: v.string(),
    /** A Connect or a Disconnect whose request got no answer */
    unreachable: v.string(),
  }),
});

export type AppConnectedApps = v.InferOutput<typeof AppConnectedAppsSchema>;
export type AppConnectionCard = v.InferOutput<typeof AppConnectionCardSchema>;

const LinkCodeValueSchema = v.pipe(v.string(), v.regex(/^\d{4}$/));

/** `POST /api/app/me/connections/link-code`'s body */
export const AppLinkCodeInputSchema = v.strictObject({
  service: ConnectionServiceSchema,
});

/**
 * Its answer: a code for the service, never shown, and what the app needs
 * to hand a session over with it (`CONNECTION_SIGN_IN`): the page to open,
 * how the web view presents itself there, where the session is read once
 * the member presses Done, and the sign-in's words.
 */
export const AppLinkCodeSchema = v.strictObject({
  code: LinkCodeValueSchema,
  expiresAt: v.number(),
  signIn: v.strictObject({
    /** The session's cookies sit on this domain or a subdomain of it */
    cookieDomain: v.string(),
    /** The cookie whose presence means signed in */
    sessionCookie: v.string(),
    /** The page the member signs in on */
    url: v.string(),
    /** The web view's user agent there: the sync reads as the same browser */
    userAgent: v.string(),
    words: v.strictObject({
      /** Done, which hands the session over */
      done: v.string(),
      /** Under the page while the member signs in */
      hint: v.string(),
      /** While the link is made */
      linking: v.string(),
      /** Done pressed with no session in the page */
      notSignedIn: v.string(),
      /** The sheet's title: "Connect Netflix" */
      title: v.string(),
      /** The link's request got no answer */
      unreachable: v.string(),
    }),
  }),
});

export type AppLinkCode = v.InferOutput<typeof AppLinkCodeSchema>;

/** `DELETE /api/app/me/connections/link-code`: the code the app still holds, cancelled */
export const AppLinkCodeCancelSchema = v.strictObject({
  code: LinkCodeValueSchema,
});

/**
 * `POST /api/app/me/connections/:service/link`: the session the app read
 * from its web view at Done, with the code it minted
 */
export const AppConnectionLinkInputSchema = v.strictObject({
  code: LinkCodeValueSchema,
  cookies: v.array(ConnectionCookieSchema),
  storage: v.optional(ConnectionStorageSchema),
});

/** The link's verdict. A refusal is an answer, not a failed request: `notice` says why */
export const AppConnectionLinkReplySchema = v.strictObject({
  notice: v.nullable(v.string()),
  ok: v.boolean(),
  /** The profile the session was on, where the service has them */
  profile: v.nullable(v.string()),
  /** A code that can't link again: the app mints a new one before Try again */
  spent: v.boolean(),
});

export type AppConnectionLinkReply = v.InferOutput<
  typeof AppConnectionLinkReplySchema
>;
