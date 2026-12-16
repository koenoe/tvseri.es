import type { ComponentProps } from 'react';

import type { IconSize } from '@/components/ui/icon/types';
import cn from '@/lib/cn';

import FoldLabel from './FoldLabel';

export type ExpandLayout = Readonly<{
  button: string;
  chevron: IconSize;
}>;

type Props = Omit<
  ComponentProps<'button'>,
  'aria-expanded' | 'children' | 'type'
> &
  Readonly<{
    layout: ExpandLayout;
    label: string;
    open: boolean;
    openLabel?: string;
  }>;

/**
 * The button every fold uses. What the press does is the caller's `onClick`;
 * how it looks is the caller's layout (each place keeps its own look).
 */
export default function ExpandButton({
  className,
  label,
  layout,
  open,
  openLabel,
  ...rest
}: Props) {
  const classes = cn(layout.button, className);
  return (
    <button aria-expanded={open} className={classes} type="button" {...rest}>
      <FoldLabel
        label={label}
        open={open}
        openLabel={openLabel}
        size={layout.chevron}
      />
    </button>
  );
}
