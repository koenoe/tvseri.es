import type { ComponentProps } from 'react';

import { checkGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import MarkSwap from '@/components/ui/icon/MarkSwap';
import type { IconSize } from '@/components/ui/icon/types';

export type StepCircleLayout = Readonly<{
  /** both states: the box, the centring, the numeral's type */
  base: string;
  check: IconSize;
  done: string;
  todo: string;
}>;

type Props = Omit<ComponentProps<'span'>, 'children' | 'className'> &
  Readonly<{
    done: boolean;
    layout: StepCircleLayout;
    number: number;
  }>;

/**
 * The number swaps to the check (`MarkSwap`, still on the first render). Each
 * place keeps its own look through its layout; any `span` prop (an
 * `aria-hidden`) is the place's own.
 */
export default function StepCircle({ done, layout, number, ...rest }: Props) {
  const classes = `${layout.base} ${done ? layout.done : layout.todo}`;
  const content = done ? (
    <Icon glyph={checkGlyph} size={layout.check} />
  ) : (
    number
  );
  const swapKey = done ? 'done' : 'number';
  return (
    <span className={classes} {...rest}>
      <MarkSwap swapKey={swapKey}>{content}</MarkSwap>
    </span>
  );
}
