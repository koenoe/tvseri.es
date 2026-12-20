import * as v from 'valibot';

import { SetupPartSchema } from '../user';

/** The native clients `/api/app/*` serves (`x-client-platform`) */
export const AppPlatformSchema = v.picklist(['ios']);

export type AppPlatform = v.InferOutput<typeof AppPlatformSchema>;

/** A build number (`CFBundleVersion` on iOS): a whole number from 1 */
const BuildSchema = v.pipe(v.number(), v.safeInteger(), v.minValue(1));

/**
 * The builds one platform may use: under `minimum` gets 426 and the app's
 * Update screen; under `recommended` still works, with a quiet nudge
 */
const BuildRangeSchema = v.pipe(
  v.object({ minimum: BuildSchema, recommended: BuildSchema }),
  v.check(
    ({ minimum, recommended }) => recommended >= minimum,
    'The recommended build is below the minimum',
  ),
);

/** The Settings rows that open the website: the app knows each by its id */
const WebLinkIdSchema = v.picklist(['connected-apps', 'import', 'export']);

/**
 * A page on our own site, which the app joins to its own origin: never a
 * URL, a protocol-relative `//host` or a backslash (`/\host`), which a
 * browser reads as another host. No whitespace or control characters
 * either: URL parsers drop tabs and newlines, so `/\t/host` would become
 * `//host` after the check.
 */
const SitePathSchema = v.pipe(
  v.string(),
  v.regex(/^\/(?![/\\])[^\\\s\p{Cc}]*$/u, 'Not a path on our own site'),
);

/** A web link's fields, in the order the contract writes them */
const webLinkEntries = {
  id: WebLinkIdSchema,
  path: SitePathSchema,
  subtitle: v.string(),
  title: v.pipe(v.string(), v.nonEmpty()),
};

const WebLinkSchema = v.object(webLinkEntries);

const SettingsSchema = v.object({ webLinks: v.array(WebLinkSchema) });

/**
 * The On tvseri.es rows of the app's Settings until the record is edited.
 * The copy is the server's so a wording change never waits on an App Store
 * release. Connecting a service is the app's own page now (Connected apps);
 * `connected-apps` stays a row id a stored record may still name.
 */
const SETTINGS_DEFAULTS: v.InferOutput<typeof SettingsSchema> = {
  webLinks: [
    {
      id: 'import',
      path: '/settings/import',
      subtitle: 'Bring your watch history in',
      title: 'Import from a CSV file',
    },
    {
      id: 'export',
      path: '/settings/data',
      subtitle: 'Download everything you’ve tracked',
      title: 'Export your history',
    },
  ],
};

/**
 * A way in: the auth server's provider id, which the app opens with
 * `provider=<id>` on `/authorize`. Lowercase, so it is safe in that URL.
 * `apple` is the app's native button and `passkey` the native passkey
 * sheet; any other id goes through the web sheet.
 */
const SignInWayIdSchema = v.pipe(
  v.string(),
  v.regex(/^[a-z][a-z0-9_-]{0,31}$/, 'Not a provider id'),
);

/** A way in's fields, in the order the contract writes them */
const signInWayEntries = {
  /** A second line under the label (“We email you a code”) */
  detail: v.optional(v.pipe(v.string(), v.nonEmpty())),
  id: SignInWayIdSchema,
  label: v.pipe(v.string(), v.nonEmpty()),
};

/** The sign-in's copy, in the order the contract writes it */
const signInEntries = {
  /** The line under the Apple button, and the title of the sheet it opens */
  others: v.pipe(v.string(), v.nonEmpty()),
  /** The card's title where sign-in starts without the scene (a mark, Settings) */
  title: v.pipe(v.string(), v.nonEmpty()),
};

const SignInSchema = v.object({
  ...signInEntries,
  ways: v.pipe(v.array(v.object(signInWayEntries)), v.minLength(1)),
});

/**
 * The ways in until the record is edited, in the order the app offers them:
 * Apple (the app pins it first whatever the order, as the HIG wants it
 * prominent), a saved passkey, then Google and the email code, as the auth
 * server has them
 */
const SIGN_IN_DEFAULTS: v.InferOutput<typeof SignInSchema> = {
  others: 'Other ways to sign in',
  title: 'Sign in',
  ways: [
    { id: 'apple', label: 'Continue with Apple' },
    { id: 'passkey', label: 'Use a passkey' },
    { id: 'google', label: 'Continue with Google' },
    { detail: 'We email you a code', id: 'code', label: 'Continue with email' },
  ],
};

/**
 * What the `/api/app/*` door does with the app token App Attest earns
 * (`x-app-token`): `off` ignores it, `report` logs a request without a good
 * one and serves it, `enforce` refuses it (401 `IntegrityRequired`). The
 * attest routes and `/me` are never gated.
 */
const AppIntegrityModeSchema = v.picklist(['off', 'report', 'enforce']);

const IntegritySchema = v.object({ mode: AppIntegrityModeSchema });

/** Report until the owner has seen genuine installs carry a token */
const INTEGRITY_DEFAULTS: v.InferOutput<typeof IntegritySchema> = {
  mode: 'report',
};

/**
 * The streaming services nobody can connect in the app for now, by their id
 * (`netflix`, `prime`, …), for every member alike: their cards and the
 * welcome's go, and the app's link is refused. A service someone already
 * connected stays with them, to read and to disconnect; the website is not
 * touched. Plain strings, not the services' own list: an id an older server
 * doesn't know must not fail the record, which would reset its build gate.
 */
const ConnectionsSchema = v.object({
  closed: v.array(v.pipe(v.string(), v.nonEmpty())),
});

/** Every service open */
const CONNECTIONS_DEFAULTS: v.InferOutput<typeof ConnectionsSchema> = {
  closed: [],
};

/**
 * The config record the server reads for the native apps. Not strict: it is
 * stored, so a field a newer writer saves must not break an older server
 * reading it. Everything but `builds` is optional with its defaults because a
 * record that fails the schema is read as the code defaults: a required field
 * would reset a stored build gate saved before it existed.
 */
export const AppConfigSchema = v.object({
  builds: v.object({ ios: BuildRangeSchema }),
  connections: v.optional(ConnectionsSchema, CONNECTIONS_DEFAULTS),
  integrity: v.optional(IntegritySchema, INTEGRITY_DEFAULTS),
  settings: v.optional(SettingsSchema, SETTINGS_DEFAULTS),
  signIn: v.optional(SignInSchema, SIGN_IN_DEFAULTS),
});

export type AppConfig = v.InferOutput<typeof AppConfigSchema>;

/** What `GET /config` answers until the record is edited, or when it fails the schema */
export const APP_CONFIG_DEFAULTS: AppConfig = {
  builds: { ios: { minimum: 1, recommended: 1 } },
  connections: CONNECTIONS_DEFAULTS,
  integrity: INTEGRITY_DEFAULTS,
  settings: SETTINGS_DEFAULTS,
  signIn: SIGN_IN_DEFAULTS,
};

/**
 * `GET /api/app/config`: the record's copy for the app, never its build
 * gate (that is the server's own, answered as a 426). Strict, like every
 * app answer, so the server's tests fail on a key the schema doesn't name.
 */
export const AppConfigAnswerSchema = v.strictObject({
  settings: v.strictObject({
    webLinks: v.array(v.strictObject(webLinkEntries)),
  }),
  signIn: v.strictObject({
    ...signInEntries,
    ways: v.array(v.strictObject(signInWayEntries)),
  }),
  /** What the app needs of the welcome before (or without) its own answer */
  welcome: v.strictObject({
    /** "Welcome didn’t load": the failed screen's heading */
    failed: v.string(),
    /** "Check your connection and try again.": the line under it */
    failedBody: v.string(),
    /** "Set up later": the failed screen's way out, as on the steps */
    later: v.string(),
    /** The steps in order: the dots its skeleton draws while it loads */
    steps: v.array(SetupPartSchema),
    /** "Try again": the failed screen's primary button */
    tryAgain: v.string(),
  }),
});

export type AppConfigAnswer = v.InferOutput<typeof AppConfigAnswerSchema>;
