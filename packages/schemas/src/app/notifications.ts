import * as v from 'valibot';

import { TASTE_LEVELS } from '../circle-people';
import { NOTIFICATION_KINDS } from '../notifications';
import { EpisodeCodeSchema } from '../series-prefs';
import { AppMomentSchema } from './lineParts';

const WordsSchema = v.pipe(v.string(), v.nonEmpty());

/**
 * What a row draws: whatever its next message would be about, as the app
 * shows it elsewhere. With nothing ahead it shows a series or a service all
 * the same, set back.
 */
const AppNotificationPictureSchema = v.variant('type', [
  /** Services flowing into tvseri.es */
  v.strictObject({
    /** One or two, the row's own first */
    logos: v.pipe(
      v.array(v.strictObject({ image: v.string(), name: v.string() })),
      v.minLength(1),
      v.maxLength(2),
    ),
    /** `none`: nothing is connected, these are ones that can be */
    state: v.picklist(['running', 'stopped', 'none']),
    type: v.literal('services'),
  }),
  /** A ticket: its days are the app's to count, from the row's `lineAt` */
  v.strictObject({
    ahead: v.boolean(),
    image: v.string(),
    type: v.literal('season'),
  }),
  v.strictObject({
    /** "S03E04"; null with nothing ahead */
    code: v.nullable(EpisodeCodeSchema),
    image: v.string(),
    type: v.literal('episode'),
  }),
  /** The next one to finish in front of others */
  v.strictObject({
    /** Up to two: ones they finished, or popular ones to a new member */
    behind: v.pipe(
      v.array(v.strictObject({ image: v.string(), seen: v.boolean() })),
      v.maxLength(2),
    ),
    next: v.nullable(
      v.strictObject({
        done: v.number(),
        image: v.string(),
        total: v.number(),
      }),
    ),
    type: v.literal('finished'),
  }),
  v.strictObject({
    /** Null under a handful of shared series */
    level: v.nullable(v.picklist(TASTE_LEVELS)),
    type: v.literal('member'),
    /** Null while nobody follows them */
    username: v.nullable(v.string()),
  }),
]);

const AppNotificationRowSchema = v.strictObject({
  id: v.picklist(NOTIFICATION_KINDS),
  /** "All 5 are running", "Blue Lights, one to go" */
  line: WordsSchema,
  /** In place of `line` where it ends with a day ("Reacher tomorrow"); null otherwise */
  lineAt: v.nullable(AppMomentSchema),
  /** The member wants them */
  on: v.boolean(),
  picture: AppNotificationPictureSchema,
  title: WordsSchema,
});

const AppNotificationsCardSchema = v.strictObject({
  action: WordsSchema,
  line: WordsSchema,
  title: WordsSchema,
});

/**
 * `GET /api/app/me/notifications`: Settings' Notifications, a row for each
 * kind of message with the next one the member would get. Whether iOS lets
 * the app send any is the phone's to say.
 */
export const AppNotificationsSchema = v.strictObject({
  lede: WordsSchema,
  rows: v.array(AppNotificationRowSchema),
  /** The card over the rows while none can come: which one, the phone knows */
  words: v.strictObject({
    /** iOS was told no: its Settings are the only way back */
    denied: AppNotificationsCardSchema,
    /** iOS hasn't asked yet */
    unasked: AppNotificationsCardSchema,
  }),
});

export type AppNotifications = v.InferOutput<typeof AppNotificationsSchema>;

/**
 * A row's choice (`PUT /api/app/me/notifications/[kind]`), and a phone's
 * coming and going (`PUT /api/app/me/devices`, `POST …/devices/remove`)
 */
export const AppNotificationsSavedSchema = v.strictObject({
  saved: v.literal(true),
});

export type AppNotificationsSaved = v.InferOutput<
  typeof AppNotificationsSavedSchema
>;
