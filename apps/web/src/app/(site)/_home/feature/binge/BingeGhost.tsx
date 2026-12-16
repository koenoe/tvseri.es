import {
  ButtonFace,
  Ghost,
  PULSE,
  TextLine,
} from '@/components/ui/ghost/ghosts';
import {
  arrowRightGlyph,
  refreshGlyph,
  variantHourglassGlyph,
} from '@/components/ui/icon/glyphs';
import { PAGE_COLUMN } from '@/components/ui/page/pageColumn';
import MomentLabel from '@/components/ui/title/MomentLabel';
import cn from '@/lib/cn';
import {
  ANOTHER_LABEL,
  DEFAULT_MODE,
  DEFAULT_PER_NIGHT,
  DONE_LABEL,
  EACH_NIGHT_LABEL,
  EACH_NIGHT_NOTE,
  ladderNote,
  NIGHTS_LABEL,
  TONIGHT_LABEL,
} from '@/lib/home/bingeCopy';
import {
  isGrouped,
  ladderRowCount,
  NIGHTS_OPTIONS,
  PER_NIGHT_OPTIONS,
  perNightLabel,
} from '@/lib/home/bingePlan';
import { FEATURE_TITLE } from '@/lib/home/homeCopy';
import { MomentFrame } from '../Moment';
import {
  BINGE_OPTION,
  BINGE_PACE_LANDING,
  BINGE_PACE_OPTION,
  ControlRow,
} from './BingeControls';
import { LadderWell } from './BingeLadder';
import {
  BINGE_ANOTHER,
  BINGE_ANOTHER_LABEL,
  BINGE_CARD,
  BINGE_CONTROLS,
  BINGE_HEAD,
  BINGE_HERO,
  BINGE_HERO_DATE,
  BINGE_HERO_FACTS,
  BINGE_HERO_KICKER,
  BINGE_INTRO,
  BINGE_OPEN,
  BINGE_POSTER,
  BINGE_RIGHT,
  BINGE_SHOW,
  BINGE_SHOW_FACTS,
  BINGE_SHOW_TITLE,
  BINGE_WELL_TITLE,
  LADDER_AXIS,
  LADDER_BAR_HEIGHT,
  LADDER_COLUMNS,
  LADDER_DATE,
  LADDER_HALF_ROW,
  LADDER_LABEL,
  LADDER_ROW,
} from './layout';

const CARD = cn(BINGE_CARD, PULSE);

const OPTION = cn(BINGE_OPTION, 'flex items-center justify-center');

/** A season count when the slot's own is unknown: a typical show */
const TYPICAL_SEASONS = 4;

const DATE_LINE = cn(LADDER_DATE, 'justify-end');

const GHOST_BAR = cn('block w-1/3 rounded-full bg-white/5', LADDER_BAR_HEIGHT);

function Controls() {
  return (
    <div className={BINGE_CONTROLS}>
      <ControlRow label={EACH_NIGHT_LABEL} note={EACH_NIGHT_NOTE}>
        {PER_NIGHT_OPTIONS.map((count) => {
          const chosen = count === DEFAULT_PER_NIGHT;
          return (
            <span
              aria-pressed={chosen}
              className={BINGE_PACE_OPTION}
              key={count}
            >
              {perNightLabel(count)}
              <small className={BINGE_PACE_LANDING}>{' '}</small>
            </span>
          );
        })}
      </ControlRow>
      <ControlRow label={NIGHTS_LABEL}>
        {NIGHTS_OPTIONS.map((option) => {
          const chosen = option.mode === DEFAULT_MODE;
          return (
            <span aria-pressed={chosen} className={OPTION} key={option.mode}>
              {option.label}
            </span>
          );
        })}
      </ControlRow>
    </div>
  );
}

function Ladder({ seasons }: Readonly<{ seasons: number }>) {
  const grouped = isGrouped(seasons);
  const kind = grouped ? 'grouped' : 'seasons';
  const rows = Array.from({ length: ladderRowCount(seasons) }, (_, n) => n);
  const axis = cn(LADDER_COLUMNS[kind], LADDER_AXIS);
  const row = cn(LADDER_COLUMNS[kind], LADDER_ROW[kind]);
  const halfRow = cn(LADDER_COLUMNS[kind], LADDER_HALF_ROW);
  const title = <TextLine className={BINGE_WELL_TITLE} width="w-36" />;
  const note = ladderNote(grouped);
  return (
    <LadderWell note={note} title={title}>
      <div className={axis}>
        <span />
        <span className="text-[11px]/5 font-semibold text-white/80">
          {TONIGHT_LABEL}
        </span>
        <span />
      </div>
      {rows.map((n) => (
        <div className={row} key={n}>
          <TextLine className={LADDER_LABEL} width="w-5" />
          <i className={GHOST_BAR} />
          <TextLine className={DATE_LINE} width="w-10" />
        </div>
      ))}
      {grouped ? <div className={halfRow} /> : null}
    </LadderWell>
  );
}

export default function BingeGhost({
  count,
}: Readonly<{
  /** the day's first show's seasons (`getFeatureSlot`) */
  count?: number | null;
}>) {
  const seasons = count ?? TYPICAL_SEASONS;
  const anotherLabel = (
    <span className={BINGE_ANOTHER_LABEL}>{ANOTHER_LABEL}</span>
  );
  return (
    <MomentFrame name="feature" placeholder>
      <div className={PAGE_COLUMN}>
        <div className={CARD}>
          <div className={BINGE_INTRO}>
            <MomentLabel
              glyph={variantHourglassGlyph}
              title={FEATURE_TITLE.binge}
            />
            <div className={BINGE_HEAD}>
              <Ghost className={BINGE_POSTER} />
              <span className={BINGE_SHOW}>
                <TextLine className={BINGE_SHOW_TITLE} width="w-28" />
                <TextLine className={BINGE_SHOW_FACTS} width="w-36" />
              </span>
              <ButtonFace
                className={BINGE_ANOTHER}
                icon={refreshGlyph}
                variant="tonal"
              >
                {anotherLabel}
              </ButtonFace>
            </div>
          </div>
          <div className={BINGE_HERO}>
            <span className={BINGE_HERO_KICKER}>{DONE_LABEL}</span>
            <TextLine
              bar="h-7 lg:h-9 xl:h-10"
              className={BINGE_HERO_DATE}
              width="w-56 lg:w-64 xl:w-80"
            />
            <TextLine className={BINGE_HERO_FACTS} width="w-52" />
          </div>
          <div className={BINGE_RIGHT}>
            <Ladder seasons={seasons} />
            <Controls />
          </div>
          <ButtonFace
            className={BINGE_OPEN}
            icon={arrowRightGlyph}
            size="md"
            variant="outline"
          >
            Open the series
          </ButtonFace>
        </div>
      </div>
    </MomentFrame>
  );
}
