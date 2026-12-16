import type { AppSetup } from '@tvseri.es/schemas';
import type { ReactNode } from 'react';

import { SETUP_HELD_BACK } from '@/components/setup/setupLayout';
import ButtonLink from '@/components/ui/button/ButtonLink';
import EmptyState from '@/components/ui/empty/EmptyState';
import { ButtonFace, PULSE } from '@/components/ui/ghost/ghosts';
import { calendarGlyph } from '@/components/ui/icon/glyphs';
import type { Glyph } from '@/components/ui/icon/types';
import RowFrame from '@/components/ui/row/RowFrame';
import RowHeader from '@/components/ui/row/RowHeader';
import { HOME_SUBTITLE, HOME_TITLE } from '@/lib/home/homeCopy';
import { SETUP_COPY } from '@/lib/welcome/copy';
import { welcomePath } from '@/lib/welcome/link';

import { THIS_WEEK_ID, THIS_WEEK_TITLE_ID } from './thisWeekLayout';

/**
 * This week for you's empty state while Finish setting up is open (with
 * nothing airing): its section's own head and a way into the welcome's step.
 * Continue watching shows nothing when empty.
 */

type Empty = AppSetup['empty']['thisWeek'];

/** The rail's own padding, so the line sits where the tickets would */
const WEEK_BODY = 'pt-6 pr-(--row-end) pb-6 pl-(--row-start)';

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
    <div className={SETUP_HELD_BACK}>
      <WeekFrame>
        <Line action={action} empty={empty} glyph={calendarGlyph} />
      </WeekFrame>
    </div>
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
