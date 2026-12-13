import { SETUP_PARTS } from '@tvseri.es/schemas';

import EmptyState from '@/components/ui/empty/EmptyState';
import { ButtonFace, PULSE, TextLine } from '@/components/ui/ghost/ghosts';
import { seasonGlyph } from '@/components/ui/icon/glyphs';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';
import { SETUP_COPY } from '@/lib/welcome/copy';

import { SETUP_BAR, SETUP_BARS, SETUP_SLOT } from './setupLayout';

const LINE = <TextLine className="text-caption" width="w-56" />;
const ACTION = (
  <ButtonFace size="sm" variant="primary">
    {SETUP_COPY.action}
  </ButtonFace>
);
const BAR = cn(SETUP_BAR, GHOST_FILL);

/**
 * The row before it streams in: its static words as they are, the line
 * (what's next, the count) a bar, the five bars and Continue as ghosts, so
 * the row fills in where it was held (`className` places it, as the row's).
 */
export default function SetupRowGhost({
  className,
}: Readonly<{ className?: string }>) {
  const classes = cn(PULSE, className);
  return (
    <div aria-hidden className={classes} data-placeholder={SETUP_SLOT}>
      <EmptyState
        action={ACTION}
        glyph={seasonGlyph}
        sub={LINE}
        title={SETUP_COPY.title}
      >
        <span className={SETUP_BARS}>
          {SETUP_PARTS.map((part) => (
            <span className={BAR} key={part} />
          ))}
        </span>
      </EmptyState>
    </div>
  );
}
