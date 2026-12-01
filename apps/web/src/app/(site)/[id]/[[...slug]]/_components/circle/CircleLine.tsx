import type { SeriesCirclePerson } from '@tvseri.es/schemas';

import { chipStyles } from '@/components/ui/button/buttonStyles';
import { usersGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import cn from '@/lib/cn';
import CircleNames from './CircleNames';
import CircleSheetTrigger from './CircleSheetTrigger';
import { LINE_ROW } from './circleBoxes';
import { circleLine } from './circleRules';
import RestCount, { openerWidths } from './RestCount';

/**
 * Your circle under the progress bar (once "Seen it before?" is answered
 * or not for this viewer): the closest matches and what they do with the
 * show, then "+N in your circle" as the outline chip that opens the sheet,
 * only when there is a +N. Nothing for an empty circle.
 */
export default function CircleLine({
  people,
}: Readonly<{ people: ReadonlyArray<SeriesCirclePerson> }>) {
  if (people.length === 0) {
    return null;
  }
  const { named, rest } = circleLine(people);
  const widths = openerWidths(rest);
  const chip = cn(chipStyles({ variant: 'outline' }), 'ml-0.5', widths);
  return (
    <div aria-label="Your circle" className={LINE_ROW} role="group">
      <Icon className="shrink-0 text-white/60" glyph={usersGlyph} size={13} />
      <CircleNames named={named} />
      {widths === null ? null : (
        <CircleSheetTrigger className={chip} people={people}>
          <RestCount rest={rest} />
        </CircleSheetTrigger>
      )}
    </div>
  );
}
