import { circleButtonStyles } from '@/components/ui/button/buttonStyles';
import Icon from '@/components/ui/icon/Icon';
import type { Glyph } from '@/components/ui/icon/types';
import cn from '@/lib/cn';

type Props = Readonly<{
  /** Where it sits on a picture (a backing so it reads there) */
  className?: string;
  controls: string;
  /** at its end: dimmed and inert, but still focusable (no focus drop to body) */
  disabled: boolean;
  glyph: Glyph;
  label: string;
  /** Hovered or focused: warm what a press would show */
  onIntent?: () => void;
  onPage: () => void;
  /** 40: a row's header; 32: on a picture, beside a chip (the Where are they set? tile) */
  size?: 32 | 40;
}>;

const HIT_TARGET = 'before:absolute before:-inset-1 before:rounded-full';
// the chevron's ink and stroke are row tokens (`ROW_LOOKS`); 1.8 until a look sets 2
const ARROW_INK = 'text-[color:var(--row-arrow-ink,rgb(255_255_255/0.8))]';

/**
 * One of the row's two round arrows: the shared circle, 40px (32 on a
 * picture). At an end it dims and ignores clicks but stays focusable. A
 * `::before` 4px outside the padding box makes the hit target 48 (40 at 32px),
 * so two 8px apart never overlap.
 */
export default function ArrowButton({
  className,
  controls,
  disabled,
  glyph,
  label,
  onIntent,
  onPage,
  size = 40,
}: Props) {
  const onClick = disabled ? undefined : onPage;
  const classes = circleButtonStyles({
    className: cn(HIT_TARGET, ARROW_INK, className),
    size,
  });
  const iconSize = size === 32 ? 16 : 18;
  return (
    <button
      aria-controls={controls}
      aria-disabled={disabled}
      aria-label={label}
      className={classes}
      onClick={onClick}
      onFocus={onIntent}
      onPointerEnter={onIntent}
      type="button"
    >
      <Icon
        className="[stroke-width:var(--row-arrow-stroke,1.8)]"
        glyph={glyph}
        size={iconSize}
      />
    </button>
  );
}
