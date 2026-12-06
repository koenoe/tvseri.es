import type { ReactNode } from 'react';
import { PULSE } from '@/components/ui/ghost/ghosts';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import SectionHead from '@/components/ui/section/SectionHead';
import cn from '@/lib/cn';

/** The id of the sub-page's title, for its section's `aria-labelledby` */
export const SUBPAGE_TITLE_ID = 'subpage-title';

/**
 * A sub-page's header (shared by Library, History and Circle). Pass `count` and
 * `description` as ready nodes (a streamed count sits in its own hole);
 * `actions` sit at the title row's end, after the count, as History's month
 * headers keep their pills.
 */
export default function SubpageHeader({
  actions,
  className,
  count,
  description,
  title,
}: Readonly<{
  actions?: ReactNode;
  className?: string;
  count?: ReactNode;
  description?: ReactNode;
  title: string;
}>) {
  const counted =
    count === undefined ? undefined : (
      <span className="text-[14px] leading-5 whitespace-nowrap text-white/60 tabular-nums">
        {count}
      </span>
    );
  const link =
    actions === undefined ? (
      counted
    ) : (
      <>
        {counted}
        {actions}
      </>
    );
  const classes = cn('flex flex-col gap-2', className);
  return (
    <header className={classes}>
      <SectionHead id={SUBPAGE_TITLE_ID} link={link} title={title} />
      {description === undefined ? null : (
        <div className="text-meta text-white/60 max-md:hidden">
          {description}
        </div>
      )}
    </header>
  );
}

/**
 * The header's count while it loads: a bar about as wide as the count (`width`)
 */
export function SubpageCountGhost({ width }: Readonly<{ width: string }>) {
  const classes = cn('inline-block h-3 rounded-6', GHOST_FILL, PULSE, width);
  return <span className={classes} />;
}
