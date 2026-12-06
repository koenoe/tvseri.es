'use client';

import type { WatchSource } from '@tvseri.es/schemas';
import { type MouseEvent, useCallback } from 'react';

import { routeGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import { SourceLogo } from '@/components/ui/source/SourceTag';
import { type CameFrom, EVERYTHING } from '@/lib/profile/cameFrom';

import PickRows, { type PickOption } from '../../_components/pick/PickRows';
import { historyHref } from '../_lib/historyHref';
import { useDiaryJump } from '../_lib/useDiaryJump';

const EVERYTHING_ICON = <Icon glyph={routeGlyph} size={16} />;

/**
 * Came from's list, shared by the sidebar's fold and the phone's sheet:
 * Everything (every episode, the header's count), then each source with a count
 * in a fixed order, so a row never moves. Each row is a link to `?from=` (Back,
 * a reload and a shared link keep it), read from the newest. Under them, once,
 * why the rows don't add up to Everything. `onPick` closes the sheet.
 */
export default function CameFromList({
  basePath,
  from,
  list,
  onPick,
}: Readonly<{
  basePath: string;
  from: WatchSource | null;
  list: CameFrom;
  onPick?: () => void;
}>) {
  const jump = useDiaryJump();
  const pick = useCallback(
    (event: MouseEvent<HTMLAnchorElement>) => jump(event, onPick),
    [jump, onPick],
  );
  const options: ReadonlyArray<PickOption> = [
    {
      count: list.everything,
      href: historyHref(basePath, {}),
      icon: EVERYTHING_ICON,
      key: '',
      label: EVERYTHING,
      name: list.everythingName,
    },
    ...list.rows.map((row) => ({
      count: row.count,
      href: historyHref(basePath, { from: row.source }),
      icon: <SourceLogo source={row.source} />,
      key: row.source,
      label: row.label,
      name: row.name,
    })),
  ];
  return (
    <PickRows
      active={from ?? ''}
      caption={list.caption}
      onPick={pick}
      options={options}
    />
  );
}
