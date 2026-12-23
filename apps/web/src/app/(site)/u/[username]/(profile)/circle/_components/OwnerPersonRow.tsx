import type { CircleRow } from '@tvseri.es/schemas';
import LevelLine from '@/components/circle/LevelLine';
import PersonRow from '@/components/circle/PersonRow';
import SharedCount from '@/components/circle/SharedCount';
import { proofLine } from '@/lib/profile/circleCopy';
import FollowButton from '../../_components/shell/FollowButton';
import WatchingLine from './WatchingLine';

/** None: the group's heading says who follows whom */
const NO_TAGS = [] as const;

export default function OwnerPersonRow({
  first,
  row,
}: Readonly<{
  first?: boolean;
  row: CircleRow;
}>) {
  const { level, sharedCount } = row.match;
  const line = (
    <LevelLine level={level}>
      <span className="min-w-0 truncate">{proofLine(row.match)}</span>
    </LevelLine>
  );
  const fact = <SharedCount count={sharedCount} />;
  const action = (
    <FollowButton
      followLabel={row.followsYou ? 'Follow back' : 'Follow'}
      initialFollowing={row.following}
      size="circle"
      userId={row.id}
      username={row.username}
    />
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
