import type { ConnectionService, ConnectionStatus } from '@tvseri.es/schemas';
import Link from 'next/link';
import { type CSSProperties, Fragment, type ReactNode } from 'react';

import AppTile from '@/components/brand/AppTile';
import RollingCount from '@/components/motion/RollingCount';
import { checkGlyph, chevronRightGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import cn from '@/lib/cn';
import type { PassVars } from '@/lib/connections/passVars';
import type { WordsPart } from '@/lib/home/syncNoteWords';
import { countTail, type SyncStripPlan } from '@/lib/home/syncStrip';

import { SYNC_STRIP_BOX, SYNC_STRIP_LINE_2 } from './continueLayout';
import SyncStripPoll from './SyncStripPoll';
import SyncStripPosters, { type SyncStripPoster } from './SyncStripPosters';
import styles from './syncStrip.module.css';

type Props = Readonly<{
  count: number;
  href: string;
  kind: SyncStripPlan['kind'];
  line: ReadonlyArray<WordsPart>;
  posters: ReadonlyArray<SyncStripPoster>;
  service: ConnectionService;
  /** The run while it runs, for the cards' poll; null once done */
  sync: ConnectionStatus['sync'];
  title: ReadonlyArray<WordsPart>;
  vars: PassVars;
}>;

const STRIP = cn(
  SYNC_STRIP_BOX,
  'text-white',
  'transition-transform duration-140 ease-out active:scale-[0.98]',
  'focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2',
  styles.ground,
);

// Two 18px lines fill the logo tile's 36px, so a title that wraps (a phone)
// leaves the box its height
const LINE_1 = 'flex min-w-0 gap-2 text-body-sm text-white/85 leading-4.5';

/** The mark keeps to the title's first line */
const MARK = 'grid h-4.5 shrink-0 place-items-center';

const TITLE = 'line-clamp-2 min-w-0 text-balance';

const COUNT =
  'line-clamp-2 min-w-0 text-balance text-meta text-white/85 tabular-nums';

// On the narrowest phones a running sync's title needs its place to stay whole
const LINE_1_RUNNING = 'max-[359px]:col-span-2';

// contrast-exempt: decorative chevron, hidden from screen readers
const CHEVRON = 'text-white/40 max-[359px]:hidden';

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
function partOf(part: WordsPart, index: number, count: number): ReactNode {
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
    <strong className="whitespace-nowrap font-semibold text-white" key={index}>
      {tail === null ? part.text : <RollingCount value={count} />}
      {tail}
    </strong>
  );
}

/**
 * Home's first-sync strip (`passes-spec` §1.5): the pass's own edge, while
 * the run brings the history in and for the rest of the day it ends. It
 * leads to that pass in Connected apps; once done its × (`SyncStripPlace`)
 * has the chevron's place. A server component: only the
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
  const running = kind === 'running';
  const line1 = cn(LINE_1, running && LINE_1_RUNNING);
  return (
    <Link className={STRIP} data-slot="sync-strip" href={href} style={style}>
      <AppTile app={service} size="strip" />
      <span className={line1}>
        <span className={MARK}>{LEAD[kind]}</span>
        <span className={TITLE}>{titleWords}</span>
      </span>
      {/* the lines read as two: a grid draws no box for this space */}{' '}
      {running ? (
        <Icon className={CHEVRON} glyph={chevronRightGlyph} size={14} />
      ) : null}
      <span className={SYNC_STRIP_LINE_2}>
        <SyncStripPosters posters={posters} />
        <span className={COUNT}>{lineWords}</span>
      </span>
      <SyncStripPoll service={service} sync={sync} />
    </Link>
  );
}
