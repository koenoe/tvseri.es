import PersonRow from '@/components/circle/PersonRow';
import { relationTags } from '@/lib/profile/circleCopy';
import type { FollowItem } from '@/lib/profile/views';
import FollowButton from '../../_components/shell/FollowButton';
import WatchingLine from './WatchingLine';

/**
 * A row on someone else's Circle: your own rows without the match line, as your
 * match with each person lives on their profile.
 */
export default function VisitorPersonRow({
  first,
  person,
}: Readonly<{ first?: boolean; person: FollowItem }>) {
  const action = person.isMe ? undefined : (
    <FollowButton
      initialFollowing={person.isFollowing}
      size="circle"
      userId={person.id}
      username={person.username}
    />
  );
  const tags = relationTags(person);
  const detail = <WatchingLine watching={person.watching} />;
  return (
    <PersonRow
      action={action}
      detail={detail}
      first={first}
      tags={tags}
      username={person.username}
    />
  );
}
