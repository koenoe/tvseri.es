import type { SeriesCirclePerson } from '@tvseri.es/schemas';

import LevelLine from '@/components/circle/LevelLine';
import PersonRow from '@/components/circle/PersonRow';
import RowDetail from '@/components/circle/RowDetail';
import SharedCount from '@/components/circle/SharedCount';

import { CIRCLE_STATE_LOOK, stateLabel } from './circleRules';
import StateText from './StateText';

const NO_TAGS = [] as const;

/**
 * A person in Your circle's sheet: the Circle page's row (name and shared
 * series, the level line, the chevron into their profile) with what they
 * do with this show as its last line. No Follow button: everyone here is
 * followed.
 */
export default function CircleSheetRow({
  person,
}: Readonly<{ person: SeriesCirclePerson }>) {
  const look = CIRCLE_STATE_LOOK[person.state];
  const fact = <SharedCount count={person.sharedCount} />;
  const line = <LevelLine level={person.level} />;
  const detail = (
    <RowDetail glyph={look.glyph} tone={look.tone}>
      <StateText className="text-white/60" words={stateLabel(person)} />
    </RowDetail>
  );
  return (
    <PersonRow
      detail={detail}
      fact={fact}
      line={line}
      tags={NO_TAGS}
      username={person.username}
    />
  );
}
