import type { SeriesCirclePerson } from '@tvseri.es/schemas';

import { chevronRightGlyph, usersGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import { HEAD_LINK } from '@/components/ui/link/headLink';
import cn from '@/lib/cn';

import CircleNames from './CircleNames';
import CircleSheetTrigger from './CircleSheetTrigger';
import { circleLine } from './circleRules';
import RestCount, { openerWidths } from './RestCount';

/** On the question row's 20px left edge, at meta size; the names in white */
const ROW =
  'flex min-h-6 items-center gap-2.5 whitespace-nowrap text-[13px] leading-5 text-white/70 md:pr-2';

/**
 * Your circle inside "Seen The Bear before?", under its hairline: the
 * closest matches and what they do with the show, then "+N in your
 * circle ›" at the row's end in the header links' style, a link that reads
 * as one and never as a fourth answer. Only when there is a +N.
 */
export default function CircleCardRow({
  people,
}: Readonly<{ people: ReadonlyArray<SeriesCirclePerson> }>) {
  if (people.length === 0) {
    return null;
  }
  const { named, rest } = circleLine(people);
  const widths = openerWidths(rest);
  const link = cn(HEAD_LINK, 'ml-auto cursor-pointer', widths);
  return (
    <div aria-label="Your circle" className={ROW} role="group">
      <Icon className="shrink-0 text-white/60" glyph={usersGlyph} size={13} />
      <CircleNames named={named} />
      {widths === null ? null : (
        <CircleSheetTrigger className={link} people={people}>
          <RestCount rest={rest} />
          <Icon glyph={chevronRightGlyph} size={13} />
        </CircleSheetTrigger>
      )}
    </div>
  );
}
