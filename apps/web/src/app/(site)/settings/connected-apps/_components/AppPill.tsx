import type { ReactNode } from 'react';

import cn from '@/lib/cn';
import type { AppSurface } from '../../_lib/appState';
import type { CardPill } from '../../_lib/cardPill';
import { type AppBrand, brandOf } from '../../_lib/services';

/** A header pill's box (the placeholder draws the same) */
export const APP_PILL_CLASS =
  'inline-flex h-6 items-center whitespace-nowrap rounded-full px-2.5 text-caption font-medium';

/**
 * A state pill's fill and words fade to the new state's (200ms); the words
 * fade in on their own (`@starting-style`), keyed by the state
 */
const CHANGES = 'transition-[background-color,color,box-shadow] duration-200';
const WORDS = 'transition-opacity duration-200 ease-out starting:opacity-0';

/**
 * The pill's tone: the card's surface, `warning` for a problem, or `fact`
 * for something always true of the service (Manual sync only)
 */
export type AppPillVariant = AppSurface | 'fact' | 'warning';

const VARIANT: Readonly<Record<Exclude<AppPillVariant, 'connected'>, string>> =
  {
    available: 'bg-white/10 text-white',
    // outlined, no fill: a filled grey pill beside the Open toggle read as a
    // second button
    fact: 'text-white/60 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.14)]',
    // grey, its words still legible
    unavailable:
      'bg-white/6 text-white/60 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.08)]',
    // the danger red of "didn't finish" and a failed save, on its own wash:
    // above 4.5:1 on every card's ground
    warning:
      'bg-[rgb(255_100_100/0.14)] text-danger shadow-[inset_0_0_0_1px_rgb(255_120_120/0.25)]',
  };

/** A card's state pill: its card's surface, or a problem's warning */
export default function AppPill({
  brand,
  children,
  variant,
}: Readonly<{
  brand: AppBrand;
  children: ReactNode;
  variant: AppPillVariant;
}>) {
  const classes = cn(
    APP_PILL_CLASS,
    CHANGES,
    variant === 'connected' ? brandOf(brand).pill : VARIANT[variant],
  );
  return (
    <span className={classes}>
      <span className={WORDS} key={variant}>
        {children}
      </span>
    </span>
  );
}

/** A card's pill from its plan (`cardPill`), or nothing */
export function StatePill({
  brand,
  pill,
}: Readonly<{ brand: AppBrand; pill: CardPill }>) {
  return pill ? (
    <AppPill brand={brand} variant={pill.tone}>
      {pill.word}
    </AppPill>
  ) : null;
}
