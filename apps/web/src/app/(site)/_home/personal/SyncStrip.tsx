import type { ConnectionService, ConnectionStatus } from '@tvseri.es/schemas';
import Link from 'next/link';
import { type CSSProperties, Fragment, type ReactNode } from 'react';

import AppTile from '@/components/brand/AppTile';
import RollingCount from '@/components/motion/RollingCount';
import { checkGlyph, chevronRightGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import cn from '@/lib/cn';
import type { PassVars } from '@/lib/connections/passVars';
import type { SyncNotePart } from '@/lib/home/syncNoteWords';
import { countTail, type SyncStripPlan } from '@/lib/home/syncStrip';

import { SYNC_STRIP_BOX, SYNC_STRIP_LINE_2 } from './continueLayout';
import SyncStripPoll from './SyncStripPoll';
import SyncStripPosters, { type SyncStripPoster } from './SyncStripPosters';
import styles from './syncStrip.module.css';

type Props = Readonly<{
  count: number;
  href: string;
  kind: SyncStripPlan['kind'];
  line: ReadonlyArray<SyncNotePart>;
  posters: ReadonlyArray<SyncStripPoster>;
  service: ConnectionService;
  /** The run while it runs, for the cards' poll; null once done */
  sync: ConnectionStatus['sync'];
  title: ReadonlyArray<SyncNotePart>;
  vars: PassVars;
}>;

const STRIP = cn(
  SYNC_STRIP_BOX,
  'text-white',
  'transition-transform duration-140 ease-out active:scale-[0.98]',
  'focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2',
  styles.ground,
);

const LINE_1 =
  'flex min-w-0 items-center gap-2 whitespace-nowrap text-body-sm text-white/85';

const RUNNING_DOT = cn(
  'relative size-2 shrink-0 rounded-full bg-white',
  styles.running,
);

const LEAD: Readonly<Record<SyncStripPlan['kind'], ReactNode>> = {
  'first-done': (
    <span
      aria-hidden="true"
      className="grid size-2 shrink-0 place-items-center"
    >
      <Icon glyph={checkGlyph} size={13} />
    </span>
  ),
  running: <span aria-hidden="true" className={RUNNING_DOT} />,
};

/** The server's words, in the strip's type; the count rolls where a part starts with it */
function partOf(part: SyncNotePart, index: number, count: number): ReactNode {
  if (part.kind === 'clock') {
    return null;
  }
  if (part.kind === 'sep') {
    // the dot is decoration; the spaces around it stay text, so a screen
    // reader still hears two words, not one
    const dot = part.text.trim();
    const [before = '', after = ''] = part.text.split(dot);
    return (
      <Fragment key={index}>
        {before}
        {/* contrast-exempt: decorative middle-dot separator (aria-hidden) */}
        <span aria-hidden="true" className="text-white/40">
          {dot}
        </span>
        {after}
      </Fragment>
    );
  }
  if (part.kind === 'text') {
    return part.text;
  }
  const tail = countTail(part.text, count);
  return (
    <strong className="font-semibold text-white" key={index}>
      {tail === null ? part.text : <RollingCount value={count} />}
      {tail}
    </strong>
  );
}

/**
 * Home's first-sync strip (`passes-spec` §1.5): the pass's own edge, while
 * the run brings the history in and for the rest of the day it ends. It
 * leads to that pass in Connected apps. A server component: only the
 * poll while the run goes on (`SyncStripPoll`), the rolling count and the
 * landing posters ship to the browser.
 */
export default function SyncStrip({
  count,
  href,
  kind,
  line,
  posters,
  service,
  sync,
  title,
  vars,
}: Props) {
  const style = vars as CSSProperties;
  const titleWords = title.map((part, index) => partOf(part, index, count));
  const lineWords = line.map((part, index) => partOf(part, index, count));
  return (
    <Link className={STRIP} data-slot="sync-strip" href={href} style={style}>
      <AppTile app={service} size="strip" />
      <span className={LINE_1}>
        {LEAD[kind]}
        <span className="min-w-0 truncate">{titleWords}</span>
      </span>
      {/* the lines read as two: a grid draws no box for this space */}{' '}
      {/* contrast-exempt: decorative chevron, hidden from screen readers */}
      <Icon className="text-white/40" glyph={chevronRightGlyph} size={14} />
      <span className={SYNC_STRIP_LINE_2}>
        <SyncStripPosters posters={posters} />
        <span className="min-w-0 truncate text-meta text-white/85 tabular-nums">
          {lineWords}
        </span>
      </span>
      <SyncStripPoll service={service} sync={sync} />
    </Link>
  );
}
