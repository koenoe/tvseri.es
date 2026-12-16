import PageDotsGhost from '@/components/ui/dots/PageDotsGhost';
import { ButtonGhost, PULSE, TextLine } from '@/components/ui/ghost/ghosts';
import { arrowRightGlyph, calendarGlyph } from '@/components/ui/icon/glyphs';
import { PAGE_COLUMN } from '@/components/ui/page/pageColumn';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import MomentLabel from '@/components/ui/title/MomentLabel';
import { titleArt } from '@/components/ui/title/titleArtSpec';
import cn from '@/lib/cn';
import { COUNTDOWN_TITLE } from '@/lib/home/homeCopy';
import { MomentFrame } from '../feature/Moment';
import OverlineRow from '../feature/OverlineRow';
import {
  COUNTDOWN_BODY,
  COUNTDOWN_CARD,
  COUNTDOWN_COUNT,
  COUNTDOWN_FACTS,
  COUNTDOWN_FOOT,
  COUNTDOWN_LABEL,
  COUNTDOWN_NUMBER,
  COUNTDOWN_OVERLINE,
  COUNTDOWN_TRACK,
  COUNTDOWN_UNIT,
} from './countdownLayout';

const CARD = cn(COUNTDOWN_CARD, PULSE);

const LOGO = cn(
  titleArt({ variant: 'feature' }).logo.box,
  'rounded-8',
  GHOST_FILL,
);
const FACTS = cn('text-meta', COUNTDOWN_FACTS);

const LABEL = (
  <MomentLabel
    className={COUNTDOWN_LABEL}
    glyph={calendarGlyph}
    title={COUNTDOWN_TITLE}
  />
);

/** Up to three premieres: the dots' usual count when the day's isn't known */
const TYPICAL = 3;

export default function CountdownGhost({
  count,
}: Readonly<{ count?: number | null }>) {
  const premieres = count ?? TYPICAL;
  const dots =
    premieres === 1 ? null : (
      <PageDotsGhost count={premieres} fill={GHOST_FILL} />
    );
  return (
    <MomentFrame name="feature" placeholder>
      <div className={PAGE_COLUMN}>
        <div className={CARD}>
          <div className={COUNTDOWN_BODY}>
            <span className={COUNTDOWN_COUNT}>
              <TextLine
                bar="h-16 md:h-24"
                className={COUNTDOWN_NUMBER}
                width="w-14 md:w-20"
              />
              <TextLine className={COUNTDOWN_UNIT} width="w-28" />
            </span>
            <span className={COUNTDOWN_TRACK} />
            <span className={LOGO} />
            <TextLine className={FACTS} width="w-40" />
          </div>
          {premieres === 1 ? (
            <div className={COUNTDOWN_FOOT}>
              <ButtonGhost icon={arrowRightGlyph} width="w-28" />
            </div>
          ) : null}
          <OverlineRow
            className={COUNTDOWN_OVERLINE}
            dots={dots}
            label={LABEL}
          />
        </div>
      </div>
    </MomentFrame>
  );
}
