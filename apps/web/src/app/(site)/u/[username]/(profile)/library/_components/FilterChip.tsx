import { formatGrouped } from '@tvseri.es/utils';

import Icon from '@/components/ui/icon/Icon';
import type { Glyph, ToggleGlyph } from '@/components/ui/icon/types';
import cn from '@/lib/cn';

import { CHIP } from './toolbarStyles';

/** `fresh`: a visitor's New to you, in its green; `plain` every other filter */
export type FilterChipTone = 'fresh' | 'plain';

const TONE: Readonly<
  Record<FilterChipTone, Readonly<{ on: string; off: string }>>
> = {
  fresh: {
    off: 'bg-[rgb(143_220_90/0.14)] text-[#b9ec95] shadow-[inset_0_0_0_1px_rgb(143_220_90/0.22)]',
    on: 'bg-[#b9ec95] text-[#152010]',
  },
  plain: { off: 'bg-white/6 text-white/80', on: 'bg-white text-ink' },
};

const COUNT_TONE: Readonly<
  Record<FilterChipTone, Readonly<{ on: string; off: string }>>
> = {
  fresh: { off: 'opacity-70', on: 'opacity-70' },
  plain: { off: 'text-white/60', on: 'text-[rgb(23_23_23/0.6)]' },
};

/**
 * One of the Library's filter chips (a visitor's New to you and You both,
 * Watching's All · Waiting to binge · Snoozed): a toggle with its glyph,
 * name and count
 */
export default function FilterChip({
  count,
  glyph,
  label,
  on,
  onPress,
  tone = 'plain',
}: Readonly<{
  count: number;
  glyph: Glyph | ToggleGlyph;
  label: string;
  on: boolean;
  onPress: () => void;
  tone?: FilterChipTone;
}>) {
  const state = on ? 'on' : 'off';
  const className = cn(CHIP, TONE[tone][state]);
  const figureClass = cn('tabular-nums', COUNT_TONE[tone][state]);
  return (
    <button
      aria-pressed={on}
      className={className}
      onClick={onPress}
      type="button"
    >
      <Icon glyph={glyph} size={13} />
      {label}
      <span className={figureClass}>{formatGrouped(count)}</span>
    </button>
  );
}
