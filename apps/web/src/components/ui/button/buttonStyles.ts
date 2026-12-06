import { cva, type VariantProps } from 'class-variance-authority';

import { FILL_BEFORE } from '@/components/motion/fillBefore';
import type { IconSize } from '@/components/ui/icon/types';
import cn from '@/lib/cn';

import { HIT_ALL, HIT_Y } from './hitArea';

/**
 * Class lists for every shared pressable control. The bases are utilities
 * (controls.css), written once in the stylesheet instead of into every
 * button's HTML and RSC payload. Each takes an optional
 * `className` that wins over the variant (merged by `cn`), so a page can
 * express a one-off state without a new variant. Focus rings come from the
 * global `:focus-visible` rule. The style guide (ButtonSection) shows each
 * variant.
 *
 * A press scales a control to 0.96 (never while disabled); a place where
 * that would distract opts out with `active:scale-none` in its `className`.
 * `none`, not `scale-100`: any scale makes the control the containing block
 * of its absolute parts, so a reach drawn against an ancestor (a whole
 * header row) would shrink under the pointer mid-press.
 */

/** The press (0.96, held at 1 while disabled), the busy and disabled cursors */
const PILL_STATES =
  'active:scale-96 disabled:active:scale-100 aria-disabled:active:scale-100 disabled:cursor-default aria-disabled:cursor-default aria-busy:cursor-progress aria-busy:opacity-50';

/** Dimmed while disabled */
const DIM = 'disabled:opacity-30 aria-disabled:opacity-30';

// Each size and each variant's look at rest is one utility (controls.css)
const pill = cva(PILL_STATES, {
  defaultVariants: { size: 'md', variant: 'outline' },
  variants: {
    size: {
      /** 44: phone targets and the Focus tile pill */
      lg: 'pill-lg text-body-sm',
      /** 40: the default */
      md: 'pill-md text-body-sm',
      /** 36: compact actions */
      sm: 'pill-sm text-body-sm',
      /** 32: the eye pill on a still */
      xs: 'pill-xs text-caption',
    },
    variant: {
      /** frosted, for buttons over a still */
      glass: `pill-glass hover:border-white/50 ${DIM}`,
      outline: `pill-outline hover:border-white/50 ${DIM}`,
      primary: [
        'pill-primary hover:bg-white/88',
        'disabled:border-transparent disabled:bg-white/20 disabled:text-white/60',
        'aria-disabled:border-transparent aria-disabled:bg-white/20 aria-disabled:text-white/60',
      ],
      /** text only until hovered: Cancel, Not now */
      quiet: `pill-quiet hover:bg-white/8 hover:text-white ${DIM}`,
      /** filled, no edge: sheet and card actions */
      tonal: `pill-tonal hover:bg-white/16 aria-pressed:bg-white aria-pressed:text-black/90 ${DIM}`,
    },
  },
});

export type ButtonVariantProps = VariantProps<typeof pill>;
export type ButtonSize = NonNullable<ButtonVariantProps['size']>;

type WithClassName = Readonly<{ className?: string }>;

export function buttonStyles({
  className,
  ...variants
}: ButtonVariantProps & WithClassName) {
  return cn(pill(variants), className);
}

export const BUTTON_ICON_SIZE: Readonly<Record<ButtonSize, IconSize>> = {
  lg: 20,
  md: 16,
  sm: 16,
  xs: 16,
};

const circle = cva(
  [
    'circle-base',
    'hover:border-white/45 hover:bg-white/6 hover:text-white active:scale-96 active:bg-white/10',
    'aria-pressed:border-white aria-pressed:text-white',
    'disabled:cursor-default disabled:opacity-30 disabled:hover:border-white/20 disabled:hover:bg-transparent disabled:active:scale-100',
    'aria-disabled:cursor-default aria-disabled:opacity-30 aria-disabled:hover:border-white/20 aria-disabled:hover:bg-transparent aria-disabled:active:scale-100',
  ],
  {
    defaultVariants: { size: 32, tone: 'outline' },
    variants: {
      size: {
        /** a dialog's ✕, a card's ⋯: 40px to the pointer (a dialog's tools sit 8px apart, so not 44) */
        32: ['size-8', HIT_ALL[6]],
        /** row arrows */
        40: 'size-10',
        /** the large ⋯ */
        44: 'size-11',
        /** hero actions */
        48: 'size-12',
      },
      tone: {
        /** on a still: the episode modal's tools */
        glass: 'bg-black/25 backdrop-blur-md',
        outline: '',
      },
    },
  },
);

export type CircleButtonVariantProps = VariantProps<typeof circle>;
export type CircleButtonSize = NonNullable<CircleButtonVariantProps['size']>;

export function circleButtonStyles({
  className,
  ...variants
}: CircleButtonVariantProps & WithClassName) {
  return cn(circle(variants), className);
}

export const CIRCLE_ICON_SIZE: Readonly<Record<CircleButtonSize, IconSize>> = {
  32: 16,
  40: 20,
  44: 20,
  48: 24,
};

const chip = cva(
  'chip-base text-caption active:scale-96 disabled:active:scale-100 aria-disabled:active:scale-100 aria-pressed:bg-white aria-pressed:text-black/90',
  {
    defaultVariants: { variant: 'subtle' },
    variants: {
      variant: {
        /** the quiet one beside them */
        outline:
          'h-7.5 px-3 text-white/80 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.16)] hover:bg-white/8 hover:text-white',
        /** keyword and sub-genre chips */
        subtle:
          'h-8 border border-white/5 bg-white/3.5 px-3 text-white hover:border-white/18 aria-pressed:border-white',
        /** 30px chips in sheets and dialogs */
        tonal: 'h-7.5 bg-white/8 px-3 text-white hover:bg-white/16',
      },
    },
  },
);

export type ChipVariantProps = VariantProps<typeof chip>;

export function chipStyles({
  className,
  ...variants
}: ChipVariantProps & WithClassName) {
  return cn(chip(variants), className);
}

// the type stays out of the utilities, so a size's own type replaces it (`cn`)
const badge = cva('', {
  defaultVariants: { variant: 'new' },
  variants: {
    variant: {
      /** S04E02 */
      code: 'badge-code text-caption',
      /** a count beside a title */
      count: 'badge-count text-caption',
      /**
       * A quiet label over artwork (the spotlight's "#3 trending this week"):
       * an outline only, no fill or glass, so it reads as part of the type
       */
      label: 'badge-label text-meta',
      /** "New" on an option */
      new: 'badge-new text-overline',
      /** "Follows you", "It’s you" beside a person: the overline's size, not its caps */
      relation: 'badge-relation text-overline tracking-normal',
    },
  },
});

export type BadgeVariantProps = VariantProps<typeof badge>;

export function badgeStyles({
  className,
  ...variants
}: BadgeVariantProps & WithClassName) {
  return cn(badge(variants), className);
}

export function segmentedStyles({ className }: WithClassName = {}) {
  return cn(
    'inline-flex items-center gap-1 rounded-full bg-black/22 p-1',
    className,
  );
}

/**
 * The pressed fill is the item's `::before`, under its words, so it can
 * glide from the item pressed before (`SegmentedItem`) without moving them.
 * It has no fade of its own: the old fill goes as the new one sets off.
 * A caller's fill colour goes on `aria-pressed:before:`.
 */
export function segmentedItemStyles({ className }: WithClassName = {}) {
  return cn(
    FILL_BEFORE,
    'inline-flex h-7.5 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full px-3 text-body-sm font-medium text-white/60',
    HIT_Y[5],
    'transition-colors duration-200 hover:text-white',
    'aria-pressed:text-white aria-pressed:before:bg-white/15',
    className,
  );
}

export function textLinkStyles({ className }: WithClassName = {}) {
  return cn(
    'cursor-pointer text-body-sm font-medium text-white/80 underline underline-offset-2 transition-colors hover:text-white',
    className,
  );
}
