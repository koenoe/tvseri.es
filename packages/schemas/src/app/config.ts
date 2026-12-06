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

/**
 * The config record the server reads for the native apps. Not strict: it is
 * stored, so a field a newer dashboard writes must not break an older server
 * reading it. Slice 0 has only the builds; switches and service copy follow.
 */
export const AppConfigSchema = v.object({
  builds: v.object({ ios: BuildRangeSchema }),
});

export type AppConfig = v.InferOutput<typeof AppConfigSchema>;

/** What `GET /config` answers until the record is edited, or when it fails the schema */
export const APP_CONFIG_DEFAULTS: AppConfig = {
  builds: { ios: { minimum: 1, recommended: 1 } },
};
