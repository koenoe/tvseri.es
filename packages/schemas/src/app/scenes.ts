import * as v from 'valibot';

const AppSignInSceneSchema = v.strictObject({
  backdrop: v.nullable(v.string()),
  body: v.string(),
  credit: v.string(),
  ground: v.string(),
  id: v.string(),
  phonePosition: v.string(),
  position: v.string(),
  quote: v.nullable(v.string()),
  show: v.string(),
  title: v.string(),
});

const AppErrorStillSchema = v.strictObject({
  credit: v.string(),
  ground: v.string(),
  id: v.string(),
  phonePosition: v.string(),
  position: v.string(),
  quote: v.nullable(v.string()),
});

const AppHeadlineStillSchema = v.strictObject({
  ...AppErrorStillSchema.entries,
  headline: v.string(),
});

/**
 * `GET /api/app/content/scenes`: build-time static sign-in and error scenes
 * shared by web and the native apps. Strict so additive future fixtures
 * trigger only `strict_object` / `picklist` issues.
 */
export const AppScenesSchema = v.strictObject({
  dataDown: v.strictObject({
    body: v.string(),
    code: v.string(),
    kicker: v.string(),
    still: AppErrorStillSchema,
    title: v.string(),
  }),
  forbidden: v.strictObject({
    body: v.string(),
    code: v.string(),
    kicker: v.string(),
    still: AppErrorStillSchema,
    title: v.string(),
  }),
  notFound: v.strictObject({
    body: v.string(),
    bodyWithPick: v.string(),
    code: v.string(),
    kicker: v.string(),
    stills: v.array(AppHeadlineStillSchema),
  }),
  offline: v.strictObject({
    appBody: v.string(),
    body: v.string(),
    code: v.string(),
    ground: v.string(),
    id: v.string(),
    kicker: v.string(),
    stills: v.array(AppHeadlineStillSchema),
    title: v.string(),
  }),
  serverError: v.strictObject({
    body: v.string(),
    code: v.string(),
    kicker: v.string(),
    still: AppErrorStillSchema,
    title: v.string(),
  }),
  signIn: v.strictObject({
    code: v.string(),
    kicker: v.string(),
    primaryAction: v.string(),
    scenes: v.array(AppSignInSceneSchema),
    secondaryAction: v.string(),
  }),
  update: v.strictObject({
    action: v.string(),
    body: v.string(),
    code: v.string(),
    kicker: v.string(),
    stills: v.array(
      v.strictObject({
        ...AppHeadlineStillSchema.entries,
        backdrop: v.string(),
      }),
    ),
  }),
});

export type AppScenes = v.InferOutput<typeof AppScenesSchema>;
