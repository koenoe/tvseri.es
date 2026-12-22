import type { CircleRow } from '@tvseri.es/schemas';
import LevelLine from '@/components/circle/LevelLine';
import PersonRow from '@/components/circle/PersonRow';
import SharedCount from '@/components/circle/SharedCount';
import Badge from '@/components/ui/button/Badge';
import { CIRCLE_COPY, proofLine } from '@/lib/profile/circleCopy';
import FollowButton from '../../_components/shell/FollowButton';
import WatchingLine from './WatchingLine';

const NO_TAGS = [] as const;

/**
 * "Follows you" beside the name from md; on a phone it sits at the end of
 * the button's row, so the name and the level line keep their width
 */
const TAG_BESIDE_NAME = 'max-md:hidden';
const TAG_BY_BUTTON = 'ml-auto md:hidden';

export default function OwnerPersonRow({
  first,
  row,
  tagged,
}: Readonly<{
  first?: boolean;
  row: CircleRow;
  /** Say that they follow you: off under "Follows you", whose heading does */
  tagged: boolean;
}>) {
  const { level, sharedCount } = row.match;
  const followsYou = tagged && row.followsYou;
  const line = (
    <LevelLine level={level}>
      <span className="min-w-0 truncate">{proofLine(row.match)}</span>
    </LevelLine>
  );
  const fact = (
    <>
      <SharedCount count={sharedCount} />
      {followsYou ? (
        <Badge className={TAG_BESIDE_NAME} variant="relation">
          {CIRCLE_COPY.followsYou}
        </Badge>
      ) : null}
    </>
  );
  const action = (
    <>
      <FollowButton
        followLabel={row.followsYou ? 'Follow back' : 'Follow'}
        initialFollowing={row.following}
        size="circle"
        userId={row.id}
        username={row.username}
      />
      {followsYou ? (
        <Badge className={TAG_BY_BUTTON} variant="relation">
          {CIRCLE_COPY.followsYou}
        </Badge>
      ) : null}
    </>
  );
  const detail = <WatchingLine watching={row.watching} />;
  return (
    <PersonRow
      action={action}
      detail={detail}
      fact={fact}
      first={first}
      line={line}
      tags={NO_TAGS}
      username={row.username}
    />
  );
}
