'use client';

import { AnimatePresence } from 'motion/react';
import { useCallback, useId, useState } from 'react';
import LocalMoment from '@/components/connections/LocalMoment';
import {
  OPTION_LINE_CLASS,
  OPTION_TITLE_CLASS,
} from '@/components/connections/layout';
import { useConnectedService } from '@/components/connections/ServiceContext';
import FoldPresence from '@/components/motion/FoldPresence';
import Badge from '@/components/ui/button/Badge';
import Button from '@/components/ui/button/Button';
import { showToast } from '@/components/ui/toast/showToast';
import { appErrorText } from '@/lib/connections/appState';
import type { NotThisShowRow } from '@/lib/connections/loadNotThisShow';
import {
  forgetLabel,
  NOT_THIS_SHOW_WORDS,
  notThisShowLede,
  notThisShowLine,
} from '@/lib/connections/notThisShow';
import { forgetNotThisShow } from '@/lib/marking/notThisShowActions';
import { SMALL_BUTTON } from '../../_components/problems/styles';

const keyOf = (row: NotThisShowRow) => `${row.title}#${row.seriesId}`;

/**
 * The titles a sync of this service won't match again ("Not this show" in
 * an unmark toast), each with Forget: the next sync may match it again.
 * Nothing when none are remembered. Forget takes the row away at once and
 * brings it back, with the error, if the server refused.
 */
export default function ServiceNotThisShow({
  items,
}: Readonly<{ items: ReadonlyArray<NotThisShowRow> }>) {
  const { id, name } = useConnectedService();
  const headingId = useId();
  const [gone, setGone] = useState<ReadonlySet<string>>(() => new Set());
  const rows = items.filter((row) => !gone.has(keyOf(row)));
  if (rows.length === 0) {
    return null;
  }

  const forget = (row: NotThisShowRow) => {
    const key = keyOf(row);
    setGone((now) => new Set(now).add(key));
    void forgetNotThisShow({
      seriesId: row.seriesId,
      service: id,
      title: row.title,
    }).then((result) => {
      if (result.ok) {
        return;
      }
      setGone((now) => {
        const next = new Set(now);
        next.delete(key);
        return next;
      });
      showToast({ title: appErrorText(name)[result.error], tone: 'error' });
    });
  };

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h3
          className={`${OPTION_TITLE_CLASS} flex items-center gap-2`}
          id={headingId}
        >
          {NOT_THIS_SHOW_WORDS.title}{' '}
          <Badge variant="count">{rows.length}</Badge>
        </h3>
        <p className={OPTION_LINE_CLASS}>{notThisShowLede(name)}</p>
      </div>
      <ul className="flex flex-col">
        <AnimatePresence initial={false}>
          {rows.map((row) => (
            <FoldPresence as="li" key={keyOf(row)}>
              <NotThisShowItem onForget={forget} row={row} />
            </FoldPresence>
          ))}
        </AnimatePresence>
      </ul>
    </section>
  );
}

function NotThisShowItem({
  onForget,
  row,
}: Readonly<{
  onForget: (row: NotThisShowRow) => void;
  row: NotThisShowRow;
}>) {
  const line = notThisShowLine(row.serviceTitle, row.show);
  const label = forgetLabel(line);
  const forget = useCallback(() => onForget(row), [onForget, row]);
  return (
    <div className="flex items-center gap-4 border-white/7 border-t py-2.5">
      <span className="min-w-0 flex-1 truncate text-body-sm">{line}</span>
      <span className="shrink-0 text-meta tabular-nums text-white/60">
        <LocalMoment at={row.at} style="day" />
      </span>
      <Button
        aria-label={label}
        className={SMALL_BUTTON}
        onClick={forget}
        size="xs"
        variant="tonal"
      >
        <span className="text-body-sm">{NOT_THIS_SHOW_WORDS.forget}</span>
      </Button>
    </div>
  );
}
