import * as v from 'valibot';

import { TASTE_LEVELS } from '../circle-people';

const AppCircleWatchingNowSchema = v.strictObject({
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
  /** "34 shared series", the count beside the level */
  sharedLine: v.string(),
  username: v.string(),
  watching: v.nullable(AppCircleWatchingNowSchema),
});

const AppVisitorPersonRowSchema = v.strictObject({
  id: v.string(),
  isFollower: v.boolean(),
  isFollowing: v.boolean(),
  isMe: v.boolean(),
  /** From the viewer's side: "It’s you", "Follows you"; [] for none */
  tags: v.array(v.string()),
  username: v.string(),
  watching: v.nullable(AppCircleWatchingNowSchema),
});

/** `GET /api/app/u/[username]/social/[type]` */
export const AppProfileSocialPageSchema = v.strictObject({
  items: v.array(AppVisitorPersonRowSchema),
  nextCursor: v.nullable(v.string()),
});

/** One list of the Circle (who they follow, who follows them), in words */
const AppCircleListCopySchema = v.strictObject({
  /** The count beside the title; null when it didn't load */
  count: v.nullable(v.number()),
  /** What an empty list draws; null for a list that is left out instead */
  empty: v.nullable(
    v.strictObject({
      /** Under the title ("Follow someone from their profile; …"); null for none */
      line: v.nullable(v.string()),
      title: v.string(),
    }),
  ),
  /** "You follow", "juno follows", "Follows juno" */
  title: v.string(),
});

/** `GET /api/app/u/[username]/circle` */
export const AppProfileCircleSchema = v.strictObject({
  /** The page's words, as the web's Circle page draws them */
  copy: v.strictObject({
    /** "Showing your 100 most recent follows" under a capped list; null otherwise */
    capped: v.nullable(v.string()),
    /** "8 following · 6 followers"; null when the counts didn't load */
    counts: v.nullable(v.string()),
    /** The line under the title; null for none (your own, following nobody) */
    description: v.nullable(v.string()),
    /** null on your own: `ownerGroups` carry their titles */
    followers: v.nullable(AppCircleListCopySchema),
    following: AppCircleListCopySchema,
    /** How a match is made: your own Circle while you follow someone; null otherwise */
    matchKey: v.nullable(
      v.strictObject({
        text: v.string(),
        title: v.string(),
      }),
    ),
    /** "Circle", "juno’s circle" */
    title: v.string(),
  }),
  followingCount: v.number(),
  isOwner: v.boolean(),
  /** Your own Circle's sections, each person in exactly one; [] on someone else's */
  ownerGroups: v.array(
    v.strictObject({
      id: v.string(),
      rows: v.array(AppCirclePersonRowSchema),
      /** "You follow each other", "You follow", "Follows you" */
      title: v.string(),
    }),
  ),
  visitorFollowers: v.nullable(AppProfileSocialPageSchema),
  visitorFollowing: v.nullable(AppProfileSocialPageSchema),
});

export type AppProfileCircle = v.InferOutput<typeof AppProfileCircleSchema>;
export type AppProfileSocialPage = v.InferOutput<
  typeof AppProfileSocialPageSchema
>;
