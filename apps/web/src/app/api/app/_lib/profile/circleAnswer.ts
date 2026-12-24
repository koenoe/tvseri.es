import 'server-only';

import type {
  AppProfileCircle,
  AppProfileFollowResult,
  AppProfileSocialPage,
  CirclePeople,
  CircleRow,
} from '@tvseri.es/schemas';
import type { ViewerContext } from '@/auth/viewerContext';
import { apiFetch } from '@/lib/api/client';
import { LEVELS, sharedSeries } from '@/lib/circle/levels';
import {
  CIRCLE_COPY,
  circleCounts,
  followNobodyLine,
  proofLine,
  relationTags,
  visitorCopy,
} from '@/lib/profile/circleCopy';
import { circleGroups } from '@/lib/profile/circleGroups';
import { readCount } from '@/lib/profile/counts';
import { loadFollowPage } from '@/lib/profile/pages';

import { AppNotFound } from '../appRoute';
import { optionalRead } from '../optionalRead';
import { requireAppProfile } from './profileUser';

type Copy = AppProfileCircle['copy'];

function mapOwnerRow(
  row: CircleRow,
): AppProfileCircle['ownerGroups'][number]['rows'][number] {
  return {
    following: row.following,
    followsYou: row.followsYou,
    id: row.id,
    level: row.match.level,
    levelWord: row.match.level ? `${LEVELS[row.match.level].word} match` : null,
    proofLine: proofLine(row.match),
    sharedCount: row.match.sharedCount,
    sharedLine: sharedSeries(row.match.sharedCount),
    username: row.username,
    watching: row.watching
      ? {
          title: row.watching.title,
        }
      : null,
  };
}

function mapVisitorRow(
  row: Awaited<ReturnType<typeof loadFollowPage>>['items'][number],
): AppProfileSocialPage['items'][number] {
  return {
    id: row.id,
    isFollower: row.isFollower,
    isFollowing: row.isFollowing,
    isMe: row.isMe,
    tags: [...relationTags(row)],
    username: row.username,
    watching: row.watching
      ? {
          title: row.watching.title,
        }
      : null,
  };
}

/**
 * Your own Circle's words: following nobody, no "closest taste first" line
 * and no match key, and one calm card that counts who already follows you
 */
function ownerCopy(circle: CirclePeople): Copy {
  const nobody = circle.following.length === 0;
  return {
    capped: circle.capped ? CIRCLE_COPY.capped : null,
    counts: circleCounts({
      followers: circle.followerCount,
      following: circle.followingCount,
    }),
    description: nobody ? null : CIRCLE_COPY.ownerDescription,
    followers: null,
    following: {
      count: circle.followingCount,
      empty: {
        line: followNobodyLine(circle.followers.length),
        title: CIRCLE_COPY.followNobody,
      },
      title: CIRCLE_COPY.following,
    },
    matchKey: nobody
      ? null
      : { text: CIRCLE_COPY.matchKeyText, title: CIRCLE_COPY.matchKeyTitle },
    title: 'Circle',
  };
}

/**
 * Someone else's Circle's words, by their name; no match key (your match
 * with each person lives on their profile). Counts that didn't load leave
 * the titles bare.
 */
function visitorCircleCopy(
  username: string,
  counts: Readonly<{ followers: number; following: number }> | null,
): Copy {
  const copy = visitorCopy(username);
  return {
    capped: null,
    counts: counts ? circleCounts(counts) : null,
    description: copy.description,
    followers: {
      count: counts?.followers ?? null,
      empty: { line: null, title: copy.followersEmpty },
      title: copy.followers,
    },
    following: {
      count: counts?.following ?? null,
      empty: { line: null, title: copy.followingEmpty },
      title: copy.following,
    },
    matchKey: null,
    title: copy.title,
  };
}

/** `GET /api/app/u/[username]/circle` */
export async function answerProfileCircle(
  viewer: ViewerContext,
  username: string,
): Promise<AppProfileCircle> {
  const { isOwner, user } = await requireAppProfile(viewer, username);

  if (isOwner) {
    const circle = await apiFetch<CirclePeople>('/me/circle/people', {
      accessToken: viewer.accessToken,
    });
    return {
      copy: ownerCopy(circle),
      followingCount: circle.followingCount,
      isOwner: true,
      ownerGroups: circleGroups(circle).map(({ id, rows, title }) => ({
        id,
        rows: rows.map(mapOwnerRow),
        title,
      })),
      visitorFollowers: null,
      visitorFollowing: null,
    };
  }

  const [followingPage, followersPage, followingCount, followerCount] =
    await Promise.all([
      loadFollowPage('following', {
        accessToken: viewer.accessToken,
        userId: user.id,
      }),
      loadFollowPage('followers', {
        accessToken: viewer.accessToken,
        userId: user.id,
      }),
      optionalRead(readCount(user.id, 'following')),
      optionalRead(readCount(user.id, 'followers')),
    ]);

  const counts =
    followerCount === null || followingCount === null
      ? null
      : { followers: followerCount, following: followingCount };

  return {
    copy: visitorCircleCopy(user.username, counts),
    followingCount: followingCount ?? followingPage.items.length,
    isOwner: false,
    ownerGroups: [],
    visitorFollowers: {
      items: followersPage.items.map(mapVisitorRow),
      nextCursor: followersPage.nextCursor,
    },
    visitorFollowing: {
      items: followingPage.items.map(mapVisitorRow),
      nextCursor: followingPage.nextCursor,
    },
  };
}

/** `GET /api/app/u/[username]/social/[type]?cursor=` */
export async function answerProfileSocial(
  viewer: ViewerContext,
  username: string,
  type: string,
  cursor?: string,
): Promise<AppProfileSocialPage> {
  if (type !== 'followers' && type !== 'following') {
    throw new AppNotFound();
  }
  const { user } = await requireAppProfile(viewer, username);
  const page = await loadFollowPage(type, {
    accessToken: viewer.accessToken,
    cursor: cursor ?? undefined,
    userId: user.id,
  });
  return {
    items: page.items.map(mapVisitorRow),
    nextCursor: page.nextCursor,
  };
}

/** `POST` / `DELETE /api/app/u/[username]/follow` */
export async function answerProfileFollow(
  viewer: ViewerContext,
  username: string,
  follow: boolean,
): Promise<AppProfileFollowResult> {
  const { isOwner, user } = await requireAppProfile(viewer, username);
  if (isOwner) {
    throw new AppNotFound();
  }
  // Read before the write: the API's counter follows from its stream a moment
  // later, so a read after it may or may not hold this follow
  const before = await optionalRead(readCount(user.id, 'followers'));
  await apiFetch(follow ? '/user/:id/follow' : '/user/:id/unfollow', {
    accessToken: viewer.accessToken,
    method: follow ? 'POST' : 'DELETE',
    params: { id: user.id },
  });
  return {
    followerCount: Math.max(0, (before ?? 0) + (follow ? 1 : -1)),
    following: follow,
  };
}
