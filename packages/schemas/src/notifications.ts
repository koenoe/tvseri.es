import * as v from 'valibot';

import { TASTE_LEVELS } from './circle-people';
import { ConnectionServiceSchema } from './connection-service';
import { readonlyArray, readonlyObject } from './readonly';

/**
 * What the app may tell a member, as the rows of its Notifications page, in
 * their order. The first sync has no row: the member asked for that one.
 */
export const NOTIFICATION_KINDS = [
  'syncs',
  'seasons',
  'episodes',
  'finished',
  'followers',
] as const;

export const NotificationKindSchema = v.picklist(NOTIFICATION_KINDS);
export type NotificationKind = v.InferOutput<typeof NotificationKindSchema>;

const isTimeZone = (zone: string): boolean => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
};

/** A zone this server doesn't know reads as UTC: the phone still registers */
const TimeZoneSchema = v.fallback(
  v.pipe(v.string(), v.maxLength(64), v.check(isTimeZone)),
  'UTC',
);

/** Apple's token for one phone, in hex: opaque, of no fixed length */
const PushTokenSchema = v.pipe(
  v.string(),
  v.regex(/^[0-9a-f]{32,400}$/, 'Not a push token'),
);

/** `PUT /me/devices`: the phone a member may be told things on */
export const RegisterDeviceSchema = v.strictObject({
  /** Which of Apple's two services gave the token: a build from Xcode's is the sandbox's */
  environment: v.picklist(['production', 'sandbox']),
  timeZone: TimeZoneSchema,
  token: PushTokenSchema,
});
export type RegisterDevice = v.InferOutput<typeof RegisterDeviceSchema>;

/** `POST /me/devices/remove`: signed out on it, or notifications off in iOS */
export const RemoveDeviceSchema = v.strictObject({ token: PushTokenSchema });

/** `PUT /me/notifications/:kind` */
export const NotificationChoiceSchema = v.strictObject({ on: v.boolean() });

/** Where a press on a message goes in the app */
const PushOpenSchema = v.variant('screen', [
  v.strictObject({ screen: v.literal('series'), seriesId: v.number() }),
  /** `YYYY-MM-DD` */
  v.strictObject({ day: v.string(), screen: v.literal('calendar') }),
  v.strictObject({
    screen: v.literal('connection'),
    service: ConnectionServiceSchema,
  }),
  v.strictObject({ screen: v.literal('member'), username: v.string() }),
  v.strictObject({ screen: v.literal('circle') }),
]);

/**
 * The part of a message that is ours, beside Apple's `aps`: what the app
 * reads when it is pressed, held or shown
 */
export const PushDataSchema = v.strictObject({
  /** The series Favourite adds, when the message is about finishing one */
  favourite: v.optional(v.number()),
  /** The row it belongs to (Stop messages like this); absent: it has none */
  kind: v.optional(NotificationKindSchema),
  open: PushOpenSchema,
  /** The poster beside the words */
  picture: v.optional(v.string()),
});
export type PushData = v.InferOutput<typeof PushDataSchema>;

const nextSeries = {
  posterImage: v.string(),
  seriesId: v.number(),
  title: v.string(),
};

/** `GET /me/notifications`: each row's choice, and what the member would get next */
export const NotificationSettingsSchema = readonlyObject({
  /** What the rows' pictures show beside what's next: series of their own */
  art: readonlyObject({
    /** The posters of the last two they finished, the latest first */
    finished: readonlyArray(v.string()),
    /** Up to two they follow that no row is about, for a row with nothing ahead */
    followed: readonlyArray(
      readonlyObject({ backdropImage: v.string(), posterImage: v.string() }),
    ),
  }),
  next: readonlyObject({
    episodes: v.nullable(
      readonlyObject({
        ...nextSeries,
        /** The evening they'd be told (epoch ms) */
        at: v.number(),
        episode: v.number(),
        /** Its still, or the series' own picture until it has one */
        image: v.string(),
        season: v.number(),
      }),
    ),
    finished: v.nullable(
      readonlyObject({
        ...nextSeries,
        left: v.number(),
        /** The episodes `left` is counted from */
        total: v.number(),
      }),
    ),
    followers: v.nullable(
      readonlyObject({
        /** When they followed (epoch ms) */
        at: v.number(),
        /** Null under a handful of shared series */
        level: v.nullable(v.picklist(TASTE_LEVELS)),
        username: v.string(),
      }),
    ),
    seasons: v.nullable(
      readonlyObject({
        ...nextSeries,
        at: v.number(),
        season: v.number(),
        what: v.picklist(['complete', 'starts']),
      }),
    ),
    syncs: readonlyObject({
      running: readonlyArray(ConnectionServiceSchema),
      stopped: readonlyArray(ConnectionServiceSchema),
    }),
  }),
  /** The kinds the member stopped */
  off: readonlyArray(NotificationKindSchema),
});
export type NotificationSettings = v.InferOutput<
  typeof NotificationSettingsSchema
>;
