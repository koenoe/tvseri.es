import type { CircleRow } from '@tvseri.es/schemas';
import LevelLine from '@/components/circle/LevelLine';
import PersonRow from '@/components/circle/PersonRow';
import { TAG } from '@/components/circle/rowBoxes';
import SharedCount from '@/components/circle/SharedCount';
import FollowButton from '../../_components/shell/FollowButton';
import { proofLine } from '../../_lib/circleCopy';
import WatchingLine from './WatchingLine';

const NO_TAGS = [] as const;

/**
 * "Follows you" beside the name from md; on a phone it sits at the end of
 * the button's row, so the name and the level line keep their width
 */
const TAG_BESIDE_NAME = `${TAG} max-md:hidden`;
const TAG_BY_BUTTON = `${TAG} ml-auto md:hidden`;

/**
 * A row on your own Circle: the name with the shared count and "Follows
 * you" on a mutual (at the end of the button's row on a phone), the level
 * meter, the level and its one-line reason, what they're watching,
 * and Following (or Follow back for someone who follows you and you don't
 * follow). No lead: the name starts the row.
 */
export default function OwnerPersonRow({
  first,
  row,
}: Readonly<{ first?: boolean; row: CircleRow }>) {
  const { level, sharedCount } = row.match;
  // in the "Follows you" section the heading says it
  const mutual = row.followsYou && row.following;
  const line = (
    <LevelLine level={level}>
      <span className="min-w-0 truncate">{proofLine(row.match)}</span>
    </LevelLine>
  );
  const fact = (
    <>
      <SharedCount count={sharedCount} />
      {mutual ? <span className={TAG_BESIDE_NAME}>Follows you</span> : null}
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
      {mutual ? <span className={TAG_BY_BUTTON}>Follows you</span> : null}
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
