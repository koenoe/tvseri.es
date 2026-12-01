import type { User } from '@tvseri.es/schemas';
import { formatGrouped, plural } from '@tvseri.es/utils';

import { memberSince } from '@/lib/profile/memberSince';
import type { SettingsCounts } from '../../_data/counts';
import type { PreviewData } from './ProfilePreview';

const joinParts = (parts: ReadonlyArray<string | null>) => {
  const present = parts.filter((part): part is string => part !== null);
  return present.length > 0 ? present : null;
};

/**
 * What the preview shows, from the session's user and the counts: only the
 * fields the client uses cross to it
 */
export default function previewData(
  user: Pick<User, 'createdAt' | 'watchProviders'>,
  counts: SettingsCounts,
  now: number,
): PreviewData {
  const since = memberSince(user.createdAt, now);
  const episodes = joinParts([
    counts.episodes === null ? null : plural(counts.episodes, 'episode'),
    counts.finished === null
      ? null
      : `${formatGrouped(counts.finished)} finished`,
  ]);
  const people = joinParts([
    counts.followers === null ? null : plural(counts.followers, 'follower'),
    counts.following === null
      ? null
      : `${formatGrouped(counts.following)} following`,
  ]);
  return {
    episodes: episodes?.join(', ') ?? null,
    // every service, as the profile's own row gets them: `WatchesOn` caps
    // the row the same way in both
    logos: (user.watchProviders ?? []).map(({ id, logo, name }) => ({
      id,
      logo,
      name,
    })),
    member: since ? `Member since ${since}` : null,
    people: people?.join(' · ') ?? null,
  };
}
