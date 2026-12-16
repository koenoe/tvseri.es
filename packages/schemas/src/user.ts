import * as v from 'valibot';
import { LastImportSchema } from './import';
import {
  MAX_WATCH_PROVIDERS,
  WatchProviderRefSchema,
  WatchProviderSchema,
} from './watch-provider';

export const RoleSchema = v.picklist(['user', 'admin']);

/**
 * Handles nobody can take: they would read as the site speaking, a role or
 * a page. Checked on a new or changed username only; a stored one is never
 * re-validated.
 */
const RESERVED_USERNAMES: ReadonlySet<string> = new Set([
  'abuse',
  'admin',
  'administrator',
  'anonymous',
  'api',
  'auth',
  'dashboard',
  'help',
  'login',
  'logout',
  'me',
  'mod',
  'moderator',
  'null',
  'official',
  'owner',
  'root',
  'security',
  'settings',
  'signin',
  'signup',
  'staff',
  'support',
  'system',
  'team',
  'tvseri-es',
  'tvseries',
  'undefined',
]);

export const isReservedUsername = (username: string): boolean =>
  RESERVED_USERNAMES.has(username);

/**
 * A generated handle is at most 25 ("honorable-hummingbird-999"). Older
 * usernames (up to 128) stay valid to read and are never rewritten: only a new
 * choice is checked (`UsernameSchema`).
 */
export const USERNAME_MAX_LENGTH = 30;

export const USERNAME_TOO_LONG = `Use ${USERNAME_MAX_LENGTH} characters or fewer.`;

const USERNAME_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/**
 * A new username: its own URL slug (`/u/<username>`). Lookups slugify, so
 * anything else would be unfindable. For writes only: reads take any stored
 * username.
 */
export const UsernameSchema = v.pipe(
  v.string(),
  v.minLength(3),
  v.maxLength(USERNAME_MAX_LENGTH, USERNAME_TOO_LONG),
  v.regex(USERNAME_PATTERN, 'Use lowercase letters, digits and single hyphens'),
  v.check((username) => !isReservedUsername(username), 'That name is reserved'),
);

/**
 * A handle as someone types it into search to find a member: an optional
 * leading `@`, any case (usernames are stored lowercase), 3 to
 * `USERNAME_MAX_LENGTH` characters like `UsernameSchema`. Exact match only:
 * never a prefix.
 */
export const MemberHandleSchema = v.pipe(
  v.string(),
  v.trim(),
  v.toLowerCase(),
  v.transform((input) => input.replace(/^@/, '')),
  v.minLength(3),
  v.maxLength(USERNAME_MAX_LENGTH),
  v.regex(USERNAME_PATTERN),
);

/** `GET /me/member?username=`: the exact-handle lookup behind search */
export const MemberLookupQuerySchema = v.object({
  username: MemberHandleSchema,
});

/** A member found by their handle: nothing but the id and the handle */
export const MemberMatchSchema = v.object({
  id: v.string(),
  username: v.string(),
});

export type MemberMatch = v.InferOutput<typeof MemberMatchSchema>;

/** ISO 3166-1 alpha-2 country code, e.g. `GB` */
export const CountryCodeSchema = v.pipe(
  v.string(),
  v.regex(/^[A-Z]{2}$/, 'Expected an ISO 3166-1 alpha-2 code like GB'),
);

export const UserSchema = v.object({
  /**
   * When the member first connected an app, a streaming service sync or
   * Plex (epoch ms): Finish setting up's history part is done and the card
   * hidden for good, a disconnect too. Stamped once by the server
   */
  appConnectedAt: v.optional(v.number()),
  country: v.optional(v.string()),
  createdAt: v.string(),
  email: v.optional(v.pipe(v.string(), v.email())),
  followerCount: v.optional(v.number()),
  followingCount: v.optional(v.number()),
  /** When all Get started steps were first done (epoch ms) */
  getStartedDoneAt: v.optional(v.number()),
  id: v.string(),
  lastImport: v.optional(LastImportSchema),
  name: v.optional(v.string()),
  role: RoleSchema,
  updatedAt: v.optional(v.string()),
  /**
   * Not `UsernameSchema`: the slug rule is for writes. A stored username from
   * before it must still parse, or `GET /me` fails and its owner is signed out.
   */
  username: v.string(),
  /**
   * When the member first kept or changed their username (epoch ms): the
   * setup's username step. Stamped by the server, never sent by a client
   */
  usernameChosenAt: v.optional(v.number()),
  version: v.number(),
  watchProviders: v.optional(v.array(WatchProviderSchema)),
  /**
   * When the member explicitly finished onboarding without connecting apps
   * (epoch ms): hides Finish setting up everywhere, stamped once by the server
   */
  welcomeDismissedAt: v.optional(v.number()),
  /**
   * When the welcome after sign-up was first shown (epoch ms): it opens by
   * itself only while this is unset, on the web and in the app alike
   */
  welcomeSeenAt: v.optional(v.number()),
});

/**
 * `PUT /me`: only the fields sent change (at least one). `country` is the
 * region that decides services and release dates.
 */
export const UpdateUserSchema = v.pipe(
  v.object({
    country: v.optional(CountryCodeSchema),
    name: v.optional(v.pipe(v.string(), v.maxLength(128))),
    username: v.optional(UsernameSchema),
  }),
  v.check(
    (input) =>
      input.country !== undefined ||
      input.name !== undefined ||
      input.username !== undefined,
    'Nothing to update',
  ),
);

/**
 * A profile save, as the web's form and the app send it: both fields every
 * time. Loose on purpose: the username rule applies only to a username that
 * is changing (`updateProfileFor`), never to the saved one.
 */
export const ProfileInputSchema = v.object({
  name: v.pipe(v.string(), v.maxLength(128)),
  username: v.pipe(v.string(), v.maxLength(128)),
});

export type ProfileInput = v.InferOutput<typeof ProfileInputSchema>;

export const UpdateWatchProvidersForUserSchema = v.object({
  watchProviders: v.pipe(
    v.array(WatchProviderRefSchema),
    v.maxLength(MAX_WATCH_PROVIDERS),
  ),
});

export type Role = v.InferOutput<typeof RoleSchema>;
export type User = v.InferOutput<typeof UserSchema>;
export type UpdateWatchProvidersForUser = v.InferOutput<
  typeof UpdateWatchProvidersForUserSchema
>;

/** `GET /me/get-started`: the card's three steps; the web checks the answer's shape before it draws it */
export const GetStartedStatusSchema = v.object({
  /** When all three were first done (epoch ms) */
  doneAt: v.nullable(v.number()),
  doneCount: v.number(),
  /** Gone: 3 days after done, or 30 days after sign-up */
  hidden: v.boolean(),
  steps: v.object({
    /** At least one show in Finished or Up to date (e.g. marked "Already seen") */
    alreadySeen: v.boolean(),
    /** An import (not undone) or Plex connected */
    history: v.boolean(),
    /** At least one streaming service picked */
    services: v.boolean(),
  }),
});

export type GetStartedStatus = Readonly<
  Omit<v.InferOutput<typeof GetStartedStatusSchema>, 'steps'> & {
    steps: Readonly<v.InferOutput<typeof GetStartedStatusSchema>['steps']>;
  }
>;

/**
 * The setup's five parts, in the welcome's order: the step a part belongs
 * to, the Finish setting up row's "n of 5" and the empty states' buttons all
 * name a part by its key
 */
export const SETUP_PARTS = [
  'services',
  'watching',
  'watched',
  'username',
  'history',
] as const;

export type SetupPart = (typeof SETUP_PARTS)[number];

export const SetupPartSchema = v.picklist(SETUP_PARTS);

/**
 * `GET /me/setup`: where the member's setup stands, read from what they have
 * (nothing is stored per part but the username's and the first connected
 * app's stamps). The rule is
 * `setupStatusOf` (@tvseri.es/utils)
 */
export const SetupStatusSchema = v.object({
  doneCount: v.number(),
  /**
   * Gone for good: an app (a streaming service or Plex) connected now or
   * once (`appConnectedAt`), or Skip & finish (`welcomeDismissedAt`). A
   * hidden status's parts may be unread
   */
  hidden: v.boolean(),
  parts: v.object({
    /** A history that keeps itself: a streaming service or Plex connected now or once (an import doesn't count) */
    history: v.boolean(),
    /** At least one streaming service picked */
    services: v.boolean(),
    /**
     * The username kept or changed (`usernameChosenAt`); an account from
     * before renames were stamped, by a handle that isn't a generated one
     */
    username: v.boolean(),
    /** A series Finished or Up to date (seen it all, or a season of it) */
    watched: v.boolean(),
    /** A series on Watching, Up to date or the watchlist */
    watching: v.boolean(),
  }),
  /** The welcome was shown (`welcomeSeenAt`) */
  welcomeSeen: v.boolean(),
});

export type SetupStatus = Readonly<
  Omit<v.InferOutput<typeof SetupStatusSchema>, 'parts'> & {
    parts: Readonly<v.InferOutput<typeof SetupStatusSchema>['parts']>;
  }
>;

/**
 * `PUT /me/welcome`: what the member just did in the welcome. The server
 * stamps the time, once: `seen` when it opened, `usernameChosen` when they
 * kept the generated username, `dismissed` when they finished onboarding
 * without connecting services
 */
export const WelcomeUpdateSchema = v.pipe(
  v.strictObject({
    dismissed: v.optional(v.literal(true)),
    seen: v.optional(v.literal(true)),
    usernameChosen: v.optional(v.literal(true)),
  }),
  v.check(
    (input) =>
      input.dismissed === true ||
      input.seen === true ||
      input.usernameChosen === true,
    'Nothing to update',
  ),
);

export type WelcomeUpdate = v.InferOutput<typeof WelcomeUpdateSchema>;

/** `DELETE /me`: the username, typed to confirm */
export const DeleteAccountSchema = v.object({
  confirm: v.pipe(v.string(), v.maxLength(128)),
});
