import * as v from 'valibot';

import { TASTE_LEVELS } from '../circle-people';

const AppCircleWatchingNowSchema = v.strictObject({
  seriesId: v.number(),
  slug: v.string(),
  title: v.string(),
});

const AppCirclePersonRowSchema = v.strictObject({
  following: v.boolean(),
  followsYou: v.boolean(),
  id: v.string(),
  level: v.nullable(v.picklist(TASTE_LEVELS)),
  levelWord: v.nullable(v.string()),
  proofLine: v.string(),
  sharedCount: v.number(),
  username: v.string(),
  watching: v.nullable(AppCircleWatchingNowSchema),
});

const AppVisitorPersonRowSchema = v.strictObject({
  id: v.string(),
  isFollower: v.boolean(),
  isFollowing: v.boolean(),
  isMe: v.boolean(),
  username: v.string(),
  watching: v.nullable(AppCircleWatchingNowSchema),
});

/** `GET /api/app/u/[username]/social/[type]` */
export const AppProfileSocialPageSchema = v.strictObject({
  items: v.array(AppVisitorPersonRowSchema),
  nextCursor: v.nullable(v.string()),
});

/** `GET /api/app/u/[username]/circle` */
export const AppProfileCircleSchema = v.strictObject({
  capped: v.boolean(),
  followerCount: v.number(),
  followingCount: v.number(),
  isOwner: v.boolean(),
  kind: v.picklist(['owner', 'visitor']),
  ownerFollowers: v.array(AppCirclePersonRowSchema),
  ownerFollowing: v.array(AppCirclePersonRowSchema),
  username: v.string(),
  visitorFollowers: v.nullable(AppProfileSocialPageSchema),
  visitorFollowing: v.nullable(AppProfileSocialPageSchema),
});

export type AppProfileCircle = v.InferOutput<typeof AppProfileCircleSchema>;
export type AppProfileSocialPage = v.InferOutput<
  typeof AppProfileSocialPageSchema
>;
