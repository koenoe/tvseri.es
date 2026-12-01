import PersonRow from '@/components/circle/PersonRow';
import { LEAD } from '@/components/circle/rowBoxes';
import { userGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import type { FollowItem } from '@/lib/profile/views';
import FollowButton from '../../_components/shell/FollowButton';
import { relationTags } from '../../_lib/circleCopy';
import WatchingLine from './WatchingLine';

const LEAD_CIRCLE = `flex items-center justify-center bg-white/6 text-white/60 ${LEAD}`;

/** No match on someone else's Circle (your match with each person lives on their profile): a plain user circle leads the row */
const lead = (
  <span className={LEAD_CIRCLE}>
    <Icon glyph={userGlyph} size={20} />
  </span>
);

/**
 * A row on someone else's Circle: the name, your relation (It's you, You
 * follow, Follows you), what they're watching, and Follow (not on
 * yourself).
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
      lead={lead}
      tags={tags}
      username={person.username}
    />
  );
}
