import PersonRow from '@/components/circle/PersonRow';
import type { FollowItem } from '@/lib/profile/views';
import FollowButton from '../../_components/shell/FollowButton';
import { relationTags } from '../../_lib/circleCopy';
import WatchingLine from './WatchingLine';

/**
 * A row on someone else's Circle: the name, your relation (It's you,
 * Follows you), what they're watching, and Follow (not on yourself): your
 * own rows without the match line, as your match with each person lives on
 * their profile.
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
