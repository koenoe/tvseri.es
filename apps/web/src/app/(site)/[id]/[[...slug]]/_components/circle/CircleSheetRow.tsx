import type { SeriesCirclePerson, SeriesCircleState } from '@tvseri.es/schemas';

import LevelLine from '@/components/circle/LevelLine';
import PersonRow from '@/components/circle/PersonRow';
import { LINE } from '@/components/circle/rowBoxes';
import SharedCount from '@/components/circle/SharedCount';
import {
  checkGlyph,
  heartGlyph,
  plusGlyph,
  progressGlyph,
} from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import type { Glyph, ToggleGlyph } from '@/components/ui/icon/types';

import { STATE_COPY } from './circleRules';

const NO_TAGS = [] as const;

const STATE_LINE = `flex min-w-0 items-center gap-2 text-meta whitespace-nowrap text-white/60 ${LINE.watching}`;

/** Each state's 13px icon: watching in cyan, as the Circle's Watching line */
const STATE_ICON: Readonly<
  Record<
    SeriesCircleState,
    Readonly<{ glyph: Glyph | ToggleGlyph; tone?: string }>
  >
> = {
  finished: { glyph: checkGlyph },
  loves: { glyph: heartGlyph },
  wants: { glyph: plusGlyph },
  watching: { glyph: progressGlyph, tone: 'text-cyan' },
};

/**
 * A person in Your circle's sheet: the Circle page's row (name and shared
 * series, the level line, the chevron into their profile) with what they
 * do with this show as its last line. No Follow button: everyone here is
 * followed.
 */
export default function CircleSheetRow({
  person,
}: Readonly<{ person: SeriesCirclePerson }>) {
  const icon = STATE_ICON[person.state];
  const iconClass = icon.tone ? `shrink-0 ${icon.tone}` : 'shrink-0';
  const fact = <SharedCount count={person.sharedCount} />;
  const line = <LevelLine level={person.level} />;
  const detail = (
    <div className={STATE_LINE}>
      <Icon className={iconClass} glyph={icon.glyph} size={13} />
      <span>{STATE_COPY[person.state].label}</span>
    </div>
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
