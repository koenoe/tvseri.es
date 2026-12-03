import type { SeriesCirclePerson } from '@tvseri.es/schemas';

import { chipStyles } from '@/components/ui/button/buttonStyles';
import { chevronRightGlyph, usersGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import { HEAD_LINK } from '@/components/ui/link/headLink';
import cn from '@/lib/cn';
import CircleNames from './CircleNames';
import CircleSheetTrigger from './CircleSheetTrigger';
import { CIRCLE_BOXES, type CircleVariant } from './circleBoxes';
import { CIRCLE_STATE_LOOK, nameCircle } from './circleRules';
import RestCount, { openerWidths } from './RestCount';

/**
 * "+N in your circle": in the card, at the row's end in the header links'
 * style with a chevron (a link that never reads as a fourth answer); on the
 * line, the outline chip. Never gives way to a long name.
 */
const OPENER: Readonly<Record<CircleVariant, string>> = {
  card: cn(HEAD_LINK, 'ml-auto shrink-0 cursor-pointer'),
  line: cn(chipStyles({ variant: 'outline' }), 'ml-0.5'),
};

/**
 * Your circle on the show page: the closest matches and what they do with
 * the show, then "+N in your circle", which opens the sheet, only when
 * there is a +N. In the Seen-before card under its hairline (`card`), or a
 * line of its own under the progress bar (`line`). Nothing for an empty
 * circle.
 */
export default function YourCircleRow({
  people: read,
  variant,
}: Readonly<{
  people: ReadonlyArray<SeriesCirclePerson>;
  variant: CircleVariant;
}>) {
  // A state this build doesn't know (the API deploys first) skips its person rather than throwing
  const people = read.filter(({ state }) =>
    Object.hasOwn(CIRCLE_STATE_LOOK, state),
  );
  if (people.length === 0) {
    return null;
  }
  const { named, rest } = nameCircle(people);
  const widths = openerWidths(rest);
  const opener = cn(OPENER[variant], widths);
  return (
    <div
      aria-label="Your circle"
      className={CIRCLE_BOXES[variant].row}
      role="group"
    >
      <Icon className="shrink-0 text-white/60" glyph={usersGlyph} size={13} />
      <CircleNames named={named} />
      {widths === null ? null : (
        <CircleSheetTrigger className={opener} people={people}>
          <RestCount rest={rest} />
          {variant === 'card' ? (
            <Icon glyph={chevronRightGlyph} size={13} />
          ) : null}
        </CircleSheetTrigger>
      )}
    </div>
  );
}
