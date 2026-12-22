import {
  Ghost,
  PULSE,
  TextGhost,
  TextLine,
} from '@/components/ui/ghost/ghosts';
import cn from '@/lib/cn';
import {
  BROUGHT_IN_PAGE,
  BROUGHT_IN_WORDS,
} from '@/lib/connections/broughtInFeed';

import {
  BROUGHT_IN_DAY,
  BROUGHT_IN_FEED,
  BROUGHT_IN_HEAD,
  BROUGHT_IN_ROW,
} from './broughtInStyles';

const ROW = cn(
  BROUGHT_IN_ROW,
  'grid grid-cols-[auto_auto_minmax(0,1fr)_auto] items-center gap-x-3 py-2',
);

/** Each ghost row's title, a step shorter down the list */
const TITLES = ['w-28', 'w-36', 'w-24'] as const;

/**
 * Beside the passes three rows are enough. In one column the rest of the
 * page is under the list, so a whole page of rows holds it where it lands.
 */
const ROWS = Array.from({ length: BROUGHT_IN_PAGE }, (_, index) => ({
  className: cn(ROW, index >= TITLES.length && 'xl:hidden'),
  key: `row-${index}`,
  title: TITLES[index % TITLES.length] ?? TITLES[0],
}));

function GhostRow({
  className,
  title,
}: Readonly<{ className: string; title: string }>) {
  return (
    <div className={className}>
      <Ghost className="h-10 w-0.75 rounded-2" />
      <Ghost className="h-13.5 w-9 rounded-6" />
      <span className="flex min-w-0 flex-col">
        <TextLine className="text-body-sm" width={title} />
        <span className="mt-0.5 flex items-center gap-2">
          <Ghost className="h-5 w-12 rounded-4" />
          <TextLine className="text-meta" width="w-9" />
        </span>
      </span>
      <TextLine className="text-meta" width="w-14" />
    </div>
  );
}

/**
 * Brought in before the feed: its head (the same words), a day and its
 * rows, row for row
 */
export default function BroughtInGhost() {
  return (
    <div aria-hidden="true" className={PULSE}>
      <p className={BROUGHT_IN_HEAD}>{BROUGHT_IN_WORDS.title}</p>
      <div>
        <TextGhost className={BROUGHT_IN_DAY}>Today</TextGhost>
        <div className={BROUGHT_IN_FEED}>
          {ROWS.map(({ className, key, title }) => (
            <GhostRow className={className} key={key} title={title} />
          ))}
        </div>
      </div>
    </div>
  );
}
