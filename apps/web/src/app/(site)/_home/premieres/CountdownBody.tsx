import type { Premiere } from '@tvseri.es/schemas';
import type { CSSProperties } from 'react';

import { calendarGlyph, seasonGlyph } from '@/components/ui/icon/glyphs';
import MetaItem from '@/components/ui/meta/MetaItem';
import MetaRow from '@/components/ui/meta/MetaRow';
import TileLink from '@/components/ui/tile/TileLink';
import TitleArt from '@/components/ui/title/TitleArt';
import { openLabel } from '@/lib/home/homeCopy';
import {
  countdownChip,
  countdownDate,
  countdownFill,
  countdownSeason,
  countdownUnit,
} from '@/lib/home/premiereFormat';
import showPath from '@/lib/routing/showPath';
import {
  COUNTDOWN_BODY,
  COUNTDOWN_COUNT,
  COUNTDOWN_FACTS,
  COUNTDOWN_NUMBER,
  COUNTDOWN_TITLE_LINK,
  COUNTDOWN_TONIGHT,
  COUNTDOWN_TRACK,
  COUNTDOWN_UNIT,
} from './countdownLayout';

export default function CountdownBody({
  premiere,
}: Readonly<{ premiere: Premiere }>) {
  const { daysAway, series } = premiere;
  const fill: CSSProperties = { width: `${countdownFill(daysAway)}%` };
  const dot: CSSProperties = { left: `${countdownFill(daysAway)}%` };
  const open = openLabel(series.title);
  const chip = countdownChip(daysAway);
  const href = showPath(series.id, series.slug);
  return (
    <div className={COUNTDOWN_BODY}>
      {daysAway > 0 ? (
        <span className={COUNTDOWN_COUNT}>
          <b className={COUNTDOWN_NUMBER}>{daysAway}</b>
          <small className={COUNTDOWN_UNIT}>{countdownUnit(daysAway)}</small>
        </span>
      ) : (
        <b className={COUNTDOWN_TONIGHT}>Tonight</b>
      )}
      <span aria-label={chip} className={COUNTDOWN_TRACK} role="img">
        <i
          className="absolute inset-y-0 left-0 rounded-2 bg-white"
          style={fill}
        />
        <b
          className="absolute -top-1 -ml-[5px] size-2.5 rounded-full bg-pink"
          style={dot}
        />
      </span>
      <TileLink
        aria-label={open}
        backdrop={series.backdropImage}
        className={COUNTDOWN_TITLE_LINK}
        href={href}
      >
        {/* one line (an override): the count above is the card's
            headline and must not move with the title */}
        <TitleArt
          oneLine
          src={series.titleTreatmentImage}
          title={series.title}
          variant="feature"
        />
      </TileLink>
      <MetaRow className={COUNTDOWN_FACTS} fit="drop">
        <MetaItem icon={calendarGlyph} tone="pink">
          {countdownDate(premiere.date)}
        </MetaItem>
        <MetaItem icon={seasonGlyph}>
          {countdownSeason(premiere.kind, premiere.seasonNumber)}
        </MetaItem>
      </MetaRow>
    </div>
  );
}
