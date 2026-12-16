import Badge from '@/components/ui/button/Badge';
import { Ghost, PULSE } from '@/components/ui/ghost/ghosts';
import { eyeGlyph, usersGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import {
  IdentityLine,
  IdentityLinkLine,
} from '@/components/ui/identity/IdentityLines';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import { isUnavailable } from '@/lib/cache/unavailable';
import { CIRCLE_COPY } from '@/lib/profile/circleCopy';
import type { ProfileCounts } from '@/lib/profile/counts';
import { readProfileCounts } from '@/lib/profile/counts';
import profilePath from '@/lib/routing/profilePath';
import { loadFollowState } from '../../_data/follow';
import type { Profile } from '../../_data/profile';
import EpisodesCount from './EpisodesCount';
import FinishedCount from './FinishedCount';
import FollowersCount from './FollowersCount';

const LINES = 'flex flex-col gap-3';
const LINES_GHOST = `${LINES} ${PULSE}`;
const COMPACT_LINE_GHOST = `flex h-5 items-center ${PULSE}`;
const COMPACT_COUNT_GHOST = `h-[13px] w-48 rounded-4 ${GHOST_FILL}`;

/**
 * The Circle's "Follows you" pill (the owner follows the viewer). Its 22px
 * overhangs the 17px line instead of growing it, so the line keeps its
 * placeholder's height when the pill streams in.
 */
const FOLLOWS_YOU = '-my-1';

export function IdentityMetaSkeleton() {
  return (
    <div aria-hidden="true" className={LINES_GHOST}>
      <Ghost className="h-[17px] w-52 rounded-4" />
      <Ghost className="h-[17px] w-48 rounded-4" />
    </div>
  );
}

export function CompactMetaSkeleton() {
  return (
    <span aria-hidden="true" className={COMPACT_LINE_GHOST}>
      <span className={COMPACT_COUNT_GHOST} />
    </span>
  );
}

/** The class of Hole's content box around these lines */
export const IDENTITY_META_CLASS = LINES;

/**
 * Counts that did not load keep their lines and say so, so the sidebar never
 * goes down with a read.
 */
export default async function IdentityMeta({
  profile,
}: Readonly<{ profile: Profile }>) {
  const [counts, follow] = await Promise.all([
    readProfileCounts(profile.user.id),
    loadFollowState(profile),
  ]);
  const known = isUnavailable(counts) ? null : counts;
  const followsYou = !isUnavailable(follow) && follow.followsYou;
  const circleHref = profilePath(profile.user.username, 'circle');
  return (
    <>
      <IdentityLine glyph={eyeGlyph}>
        {episodesLine(known, ', ', profile.user.username)}
      </IdentityLine>
      <IdentityLinkLine glyph={usersGlyph} href={circleHref}>
        {known === null ? (
          'Followers and following'
        ) : (
          <span className="tabular-nums">
            <FollowersCount
              followers={known.followers}
              following={known.following}
              userId={profile.user.id}
            />
          </span>
        )}
        {followsYou ? (
          <Badge className={FOLLOWS_YOU} variant="relation">
            {CIRCLE_COPY.followsYou}
          </Badge>
        ) : null}
      </IdentityLinkLine>
    </>
  );
}

/** "5,341 episodes, 218 finished" (the compact identity joins them with " · ") */
function episodesLine(
  known: ProfileCounts | null,
  separator: string,
  username: string,
) {
  if (known === null) {
    return 'Counts unavailable right now';
  }
  return known.episodes === 0 ? (
    'No episodes yet'
  ) : (
    // the counts move with this tab's marks: their digits keep their width
    <span className="tabular-nums">
      <EpisodesCount episodes={known.episodes} username={username} />
      {separator}
      <FinishedCount finished={known.finished} username={username} />
    </span>
  );
}

export async function CompactIdentityMeta({
  profile,
}: Readonly<{ profile: Profile }>) {
  const counts = await readProfileCounts(profile.user.id);
  return (
    <span className="flex min-w-0 items-center gap-2 text-[13px] leading-5 whitespace-nowrap text-white/60">
      <Icon className="size-[13px] shrink-0" glyph={eyeGlyph} size={13} />
      {/* More room to the clip than to the layout: the count's ring
          (`FinishedCount`) passes the line's end, top and bottom */}
      <span className="-my-1 -mr-2 truncate py-1 pr-2">
        {episodesLine(
          isUnavailable(counts) ? null : counts,
          ' · ',
          profile.user.username,
        )}
      </span>
    </span>
  );
}
