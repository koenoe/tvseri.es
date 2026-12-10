import * as v from 'valibot';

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
 * release.
 */
const SETTINGS_DEFAULTS: v.InferOutput<typeof SettingsSchema> = {
  webLinks: [
    {
      id: 'connected-apps',
      path: '/settings/connected-apps',
      subtitle:
        'Sync what you watch automatically, with the tvseri.es browser extension',
      title: 'Connect streaming services',
    },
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
 * The config record the server reads for the native apps. Not strict: it is
 * stored, so a field a newer writer saves must not break an older server
 * reading it. `settings` and `integrity` are optional with their defaults because a record
 * that fails the schema is read as the code defaults: a required field
 * would reset a stored build gate saved before it existed.
 */
export const AppConfigSchema = v.object({
  builds: v.object({ ios: BuildRangeSchema }),
  integrity: v.optional(IntegritySchema, INTEGRITY_DEFAULTS),
  settings: v.optional(SettingsSchema, SETTINGS_DEFAULTS),
});

export type AppConfig = v.InferOutput<typeof AppConfigSchema>;

/** What `GET /config` answers until the record is edited, or when it fails the schema */
export const APP_CONFIG_DEFAULTS: AppConfig = {
  builds: { ios: { minimum: 1, recommended: 1 } },
  integrity: INTEGRITY_DEFAULTS,
  settings: SETTINGS_DEFAULTS,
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
});

export type AppConfigAnswer = v.InferOutput<typeof AppConfigAnswerSchema>;
