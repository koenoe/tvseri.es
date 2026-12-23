import { circleButtonStyles } from '@/components/ui/button/buttonStyles';
import Icon from '@/components/ui/icon/Icon';
import type { Glyph } from '@/components/ui/icon/types';

type Props = Readonly<{
  controls: string;
  /** at its end: dimmed and inert, but still focusable (no focus drop to body) */
  disabled: boolean;
  glyph: Glyph;
  label: string;
  onPage: () => void;
}>;

// the chevron's ink and stroke are row tokens (`ROW_LOOKS`); 1.8 until a look sets 2
const ARROW_INK = 'text-[color:var(--row-arrow-ink,rgb(255_255_255/0.8))]';
const CIRCLE = circleButtonStyles({
  className: `before:absolute before:-inset-1 before:rounded-full ${ARROW_INK}`,
  size: 40,
});

/**
 * A row's 40px arrow. A `::before` 4px outside the padding box makes the hit
 * target 48, so two 8px apart never overlap.
 */
export default function ArrowButton({
  controls,
  disabled,
  glyph,
  label,
  onPage,
}: Props) {
  const onClick = disabled ? undefined : onPage;
  return (
    <button
      aria-controls={controls}
      aria-disabled={disabled}
      aria-label={label}
      className={CIRCLE}
      onClick={onClick}
      type="button"
    >
      <Icon
        className="[stroke-width:var(--row-arrow-stroke,1.8)]"
        glyph={glyph}
        size={18}
      />
    </button>
  );
}
