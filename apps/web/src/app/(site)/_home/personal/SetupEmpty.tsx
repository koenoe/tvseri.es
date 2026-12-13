import type { AppSetup } from '@tvseri.es/schemas';
import type { ReactNode } from 'react';

import ButtonLink from '@/components/ui/button/ButtonLink';
import EmptyState from '@/components/ui/empty/EmptyState';
import { ButtonFace, PULSE } from '@/components/ui/ghost/ghosts';
import { calendarGlyph, playGlyph } from '@/components/ui/icon/glyphs';
import type { Glyph } from '@/components/ui/icon/types';
import RowFrame from '@/components/ui/row/RowFrame';
import RowHeader from '@/components/ui/row/RowHeader';
import cn from '@/lib/cn';
import { HOME_SUBTITLE, HOME_TITLE } from '@/lib/home/homeCopy';
import { SETUP_COPY } from '@/lib/welcome/copy';
import { welcomePath } from '@/lib/welcome/link';

import {
  CONTINUE_HEAD,
  CONTINUE_SECTION,
  CONTINUE_TITLE,
} from './continueLayout';
import { THIS_WEEK_ID, THIS_WEEK_TITLE_ID } from './thisWeekLayout';

/**
 * Home's two empty states while Finish setting up is open: Continue watching
 * with nothing in progress and This week for you with nothing airing, each
 * with its section's own head and a way into the welcome's step. A member
 * past their setup never sees them (the sections draw nothing, as before).
 * Each placeholder is the same block, its words as they are (they are the
 * server's but fixed) and its button a ghost.
 */

type Empty = AppSetup['empty']['continueWatching'];

/** The rail's own padding, so the line sits where the tickets would */
const WEEK_BODY = 'pt-6 pr-(--row-end) pb-6 pl-(--row-start)';

const CONTINUE_TITLE_ID = 'continue-watching-title';

function Line({
  action,
  empty,
  glyph,
}: Readonly<{
  action: ReactNode;
  empty: Pick<Empty, 'body' | 'title'>;
  glyph: Glyph;
}>) {
  return (
    <EmptyState
      action={action}
      glyph={glyph}
      sub={empty.body}
      title={empty.title}
    />
  );
}

const linkTo = (empty: Empty) => (
  <ButtonLink href={welcomePath({ step: empty.part })} size="sm">
    {empty.action}
  </ButtonLink>
);

const ghostOf = (empty: Pick<Empty, 'action'>) => (
  <ButtonFace size="sm">{empty.action}</ButtonFace>
);

function ContinueFrame({
  busy,
  children,
}: Readonly<{ busy?: boolean; children: ReactNode }>) {
  const classes = cn(CONTINUE_SECTION, busy && PULSE);
  const name = 'continue-empty';
  return (
    <section
      aria-hidden={busy}
      aria-labelledby={busy ? undefined : CONTINUE_TITLE_ID}
      className={classes}
      data-placeholder={busy ? name : undefined}
      data-slot={busy ? undefined : name}
    >
      <div className={CONTINUE_HEAD}>
        <h2
          className={CONTINUE_TITLE}
          id={busy ? undefined : CONTINUE_TITLE_ID}
        >
          {HOME_TITLE['continue-watching']}
        </h2>
      </div>
      {children}
    </section>
  );
}

export function ContinueEmpty({ empty }: Readonly<{ empty: Empty }>) {
  const action = linkTo(empty);
  return (
    <ContinueFrame>
      <Line action={action} empty={empty} glyph={playGlyph} />
    </ContinueFrame>
  );
}

const CONTINUE_WORDS = SETUP_COPY.empty.continueWatching;
const CONTINUE_GHOST_ACTION = ghostOf(CONTINUE_WORDS);

export function ContinueEmptyGhost() {
  return (
    <ContinueFrame busy>
      <Line
        action={CONTINUE_GHOST_ACTION}
        empty={CONTINUE_WORDS}
        glyph={playGlyph}
      />
    </ContinueFrame>
  );
}

function WeekFrame({
  busy,
  children,
}: Readonly<{ busy?: boolean; children: ReactNode }>) {
  // its own id: the week's tickets ghost sits beside it in the placeholder
  const titleId = busy ? `${THIS_WEEK_ID}-empty-title` : THIS_WEEK_TITLE_ID;
  return (
    <RowFrame
      aria-busy={busy}
      inset="page"
      look="home"
      name={`${THIS_WEEK_ID}-empty`}
      tiles="backdrop"
      titleId={titleId}
    >
      <RowHeader
        subtitle={HOME_SUBTITLE['this-week']}
        subtitleGlyph={calendarGlyph}
        title={HOME_TITLE['this-week']}
        titleId={titleId}
      />
      <div className={WEEK_BODY}>{children}</div>
    </RowFrame>
  );
}

export function ThisWeekEmpty({ empty }: Readonly<{ empty: Empty }>) {
  const action = linkTo(empty);
  return (
    <WeekFrame>
      <Line action={action} empty={empty} glyph={calendarGlyph} />
    </WeekFrame>
  );
}

const WEEK_WORDS = SETUP_COPY.empty.thisWeek;
const WEEK_GHOST_ACTION = ghostOf(WEEK_WORDS);

export function ThisWeekEmptyGhost() {
  return (
    <WeekFrame busy>
      <div className={PULSE}>
        <Line
          action={WEEK_GHOST_ACTION}
          empty={WEEK_WORDS}
          glyph={calendarGlyph}
        />
      </div>
    </WeekFrame>
  );
}
