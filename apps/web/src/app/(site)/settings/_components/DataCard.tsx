import type { ReactNode } from 'react';
import Badge from '@/components/ui/button/Badge';
import { CARD_PAD, CARD_SURFACE } from '@/components/ui/card/cardStyles';
import Dot from '@/components/ui/lane/Dot';
import cn from '@/lib/cn';

/** A card's "New" badge (not capitals). */
function NewBadge() {
  return (
    <Badge className="ml-auto h-4.5 px-1.5 text-caption font-medium normal-case text-white/80">
      New
    </Badge>
  );
}

/**
 * A settings card: a dot, a title and its rows (`DataRow`): Your data's
 * Export and Delete account, Passkeys' list. `isNew` puts the "New" badge on a card that offers something new (Export);
 * off by default, so a card never claims it by inheriting it.
 */
export function DataCard({
  children,
  danger = false,
  dot,
  isNew = false,
  title,
}: Readonly<{
  children: ReactNode;
  danger?: boolean;
  dot: string;
  isNew?: boolean;
  title: string;
}>) {
  // the danger card keeps the surface's shape and swaps its fill and ring
  const classes = cn(
    'flex flex-col gap-6',
    CARD_SURFACE,
    CARD_PAD,
    danger &&
      'bg-[rgb(255_90_90/0.03)] shadow-[inset_0_0_0_1px_rgb(255_120_120/0.22)]',
  );
  return (
    <section className={classes}>
      <div className="-mb-2 flex min-h-6 items-center gap-3">
        <Dot colour={dot} />
        <h3 className="text-body">{title}</h3>
        {isNew ? <NewBadge /> : null}
      </div>
      {children}
    </section>
  );
}

export function DataRow({
  action,
  children,
  title,
}: Readonly<{
  action: ReactNode;
  children: ReactNode;
  /** A ghost line in a skeleton */
  title: ReactNode;
}>) {
  return (
    <div className="flex items-center gap-4 max-md:flex-wrap max-md:gap-y-3">
      <span className="flex min-w-0 flex-1 flex-col gap-2 max-md:basis-full">
        <b className="text-body-sm font-semibold">{title}</b>
        <span className="text-meta text-white/60">{children}</span>
      </span>
      {action}
    </div>
  );
}
