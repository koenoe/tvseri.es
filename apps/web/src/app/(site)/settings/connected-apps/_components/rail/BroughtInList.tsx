import type { CSSProperties } from 'react';

import CodeBadge from '@/components/ui/button/CodeBadge';
import LanePoster from '@/components/ui/lane/LanePoster';
import TileLink from '@/components/ui/tile/TileLink';
import cn from '@/lib/cn';
import type {
  BroughtInDay,
  BroughtInRow,
} from '@/lib/connections/broughtInDays';
import type { BroughtInFeed } from '@/lib/connections/broughtInFeed';
import showPath from '@/lib/routing/showPath';

import styles from './broughtIn.module.css';
import {
  BROUGHT_IN_DAY,
  BROUGHT_IN_FEED,
  BROUGHT_IN_HEAD,
  BROUGHT_IN_ROW,
} from './broughtInStyles';

type Services = ReadonlyArray<BroughtInFeed['services'][number]>;

/** The bar: 3 × 40 in the service's colour, from the feed */
const BAR = 'h-10 w-0.75 rounded-2 bg-(--bi-brand)';
const LINK =
  'grid grid-cols-[auto_auto_minmax(0,1fr)_auto] items-center gap-x-3 py-2';
const ROW = cn(BROUGHT_IN_ROW, styles.row);
const SUB =
  'mt-0.5 flex items-center gap-2 text-meta whitespace-nowrap text-white/80';

function Row({
  row,
  services,
}: Readonly<{ row: BroughtInRow; services: Services }>) {
  const service = services.find(({ id }) => id === row.service);
  const style = { '--bi-brand': service?.brand } as CSSProperties;
  const href = showPath(row.seriesId);
  const at = new Date(row.at).toISOString();
  const poster = row.poster ?? '';
  return (
    <li className={ROW} data-bi-row="" data-service={row.service} style={style}>
      <TileLink className={LINK} href={href} prefetchOn="intent">
        <span aria-hidden="true" className={BAR} />
        <LanePoster className="rounded-6" src={poster} width={36} />
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-body-sm font-medium">{row.title}</span>
          <span className={SUB}>
            <CodeBadge code={row.code} size="tile" />
            <time className="tabular-nums" dateTime={at}>
              {row.time}
            </time>
          </span>
        </span>
        <span className="text-meta whitespace-nowrap text-white/80">
          {service?.name}
        </span>
      </TileLink>
    </li>
  );
}

/**
 * Brought in (`passes-spec` §1.4): every service's watches in one
 * timeline, by the viewer's day, each row in its service's colour and
 * opening its series. Presentational: `BroughtInPanel` reads the feed.
 */
export default function BroughtInList({
  days,
  empty,
  services,
  title,
}: Readonly<{
  days: ReadonlyArray<BroughtInDay>;
  /** The feed's "What your services bring in shows here, newest first." */
  empty: string;
  services: Services;
  /** The feed's "Brought in" */
  title: string;
}>) {
  return (
    <section>
      <h2 className={BROUGHT_IN_HEAD}>{title}</h2>
      {days.length === 0 ? (
        <p className="px-1 pt-1 text-body-sm text-white/80">{empty}</p>
      ) : (
        days.map((day) => (
          <div key={day.key}>
            <h3 className={BROUGHT_IN_DAY}>{day.label}</h3>
            <ul className={BROUGHT_IN_FEED}>
              {day.rows.map((row) => (
                <Row
                  key={`${row.at}:${row.seriesId}:${row.season}:${row.episode}`}
                  row={row}
                  services={services}
                />
              ))}
            </ul>
          </div>
        ))
      )}
    </section>
  );
}
