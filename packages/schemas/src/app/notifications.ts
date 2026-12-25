import * as v from 'valibot';

import { TASTE_LEVELS } from '../circle-people';
import { NOTIFICATION_KINDS } from '../notifications';
import { AppMomentSchema } from './lineParts';

const WordsSchema = v.pipe(v.string(), v.nonEmpty());

/** What stands before a row: whatever its next message would be about */
const AppNotificationMarkSchema = v.variant('type', [
  v.strictObject({
    image: v.string(),
    name: v.string(),
    type: v.literal('logo'),
  }),
  v.strictObject({ image: v.string(), type: v.literal('poster') }),
  v.strictObject({
    level: v.picklist(TASTE_LEVELS),
    type: v.literal('level'),
  }),
]);

const AppNotificationRowSchema = v.strictObject({
  id: v.picklist(NOTIFICATION_KINDS),
  /** "All 5 are running", "Blue Lights, one to go" */
  line: WordsSchema,
  /** In place of `line` where it ends with a day ("Reacher tomorrow"); null otherwise */
  lineAt: v.nullable(AppMomentSchema),
  /** Null with nothing ahead: the app draws the row's own icon */
  mark: v.nullable(AppNotificationMarkSchema),
  /** The member wants them */
  on: v.boolean(),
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
