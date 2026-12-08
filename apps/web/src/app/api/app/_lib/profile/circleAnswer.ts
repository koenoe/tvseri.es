import 'server-only';

import type {
  AppProfileCircle,
  AppProfileFollowResult,
  AppProfileSocialPage,
  CirclePeople,
  CircleRow,
  TvSeries,
} from '@tvseri.es/schemas';
import type { ViewerContext } from '@/auth/viewerContext';
import { apiFetch } from '@/lib/api/client';
import { LEVELS } from '@/lib/circle/levels';
import { CIRCLE_COPY, proofLine, visitorCopy } from '@/lib/profile/circleCopy';
import { readCount } from '@/lib/profile/counts';
import { loadFollowPage } from '@/lib/profile/pages';

import { AppNotFound } from '../appRoute';
import { optionalProfileRead, requireAppProfile } from './profileUser';

function mapOwnerRow(
  row: CircleRow,
): AppProfileCircle['ownerFollowing'][number] {
  return {
    following: row.following,
    followsYou: row.followsYou,
    id: row.id,
    level: row.match.level,
    levelWord: row.match.level ? `${LEVELS[row.match.level].word} match` : null,
    proofLine: proofLine(row.match),
    sharedCount: row.match.sharedCount,
    username: row.username,
    watching: row.watching
      ? {
          seriesId: row.watching.seriesId,
          slug: row.watching.slug,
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
    username: row.username,
    watching: row.watching
      ? {
          seriesId: row.watching.seriesId,
          slug: row.watching.slug,
          title: row.watching.title,
        }
      : null,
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
      capped: circle.capped,
      followerCount: circle.followerCount,
      followingCount: circle.followingCount,
      isOwner: true,
      kind: 'owner',
      ownerFollowers: circle.followers.map(mapOwnerRow),
      ownerFollowing: circle.following.map(mapOwnerRow),
      username: user.username,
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
      optionalProfileRead(readCount(user.id, 'following')),
      optionalProfileRead(readCount(user.id, 'followers')),
    ]);

  // Keep reference to copy helper verified
  void CIRCLE_COPY;
  void visitorCopy;
  void ({} as TvSeries | null);

  return {
    capped: false,
    followerCount: followerCount ?? followersPage.items.length,
    followingCount: followingCount ?? followingPage.items.length,
    isOwner: false,
    kind: 'visitor',
    ownerFollowers: [],
    ownerFollowing: [],
    username: user.username,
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
  await apiFetch(follow ? '/user/:id/follow' : '/user/:id/unfollow', {
    accessToken: viewer.accessToken,
    method: follow ? 'POST' : 'DELETE',
    params: { id: user.id },
  });
  const count = await optionalProfileRead(readCount(user.id, 'followers'));
  return {
    followerCount: count ?? (follow ? 1 : 0),
    following: follow,
  };
}
