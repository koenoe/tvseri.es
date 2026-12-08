import * as v from 'valibot';

import { AppProfileProviderIconSchema } from './profileParts';

const AppCalendarMonthSchema = v.strictObject({
  hasHeld: v.boolean(),
  key: v.string(),
  label: v.string(),
  shows: v.number(),
  summary: v.string(),
  year: v.number(),
});

const AppCalendarShowSchema = v.strictObject({
  backdropColor: v.string(),
  movedFrom: v.nullable(v.string()),
  onWatchlist: v.boolean(),
  poster: v.string(),
  provider: v.nullable(AppProfileProviderIconSchema),
  seriesId: v.number(),
  slug: v.string(),
  title: v.string(),
});

const AppCalendarTicketSchema = v.strictObject({
  code: v.nullable(v.string()),
  dateText: v.string(),
  episode: v.number(),
  episodesCount: v.number(),
  held: v.boolean(),
  kind: v.picklist(['episode', 'finale', 'premiere']),
  label: v.string(),
  note: v.nullable(v.string()),
  onWatchlist: v.boolean(),
  release: v.picklist(['full-season', 'weekly']),
  season: v.number(),
  seriesId: v.number(),
});

const AppCalendarDaySchema = v.strictObject({
  allHeld: v.boolean(),
  date: v.string(),
  daysToGo: v.number(),
  episodeCount: v.number(),
  hasFinale: v.boolean(),
  hasPremiere: v.boolean(),
  summary: v.string(),
  tickets: v.array(AppCalendarTicketSchema),
});

const AppCalendarNoDateItemSchema = v.strictObject({
  confidence: v.nullable(v.picklist(['high', 'low', 'medium'])),
  estimateCode: v.string(),
  estimateWords: v.string(),
  lastAiredText: v.nullable(v.string()),
  poster: v.string(),
  seriesId: v.number(),
  slug: v.string(),
  title: v.string(),
});

/** `GET /api/app/u/[username]/calendar` */
export const AppProfileCalendarSchema = v.strictObject({
  days: v.array(AppCalendarDaySchema),
  from: v.string(),
  isOwner: v.boolean(),
  months: v.array(AppCalendarMonthSchema),
  noDateYet: v.strictObject({
    listed: v.array(AppCalendarNoDateItemSchema),
    renewed: v.array(AppCalendarNoDateItemSchema),
    total: v.number(),
  }),
  shows: v.array(AppCalendarShowSchema),
  summary: v.string(),
  to: v.string(),
  today: v.string(),
  username: v.string(),
});

export type AppProfileCalendar = v.InferOutput<typeof AppProfileCalendarSchema>;
