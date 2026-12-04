import type { ReactNode } from 'react';

import RollingNumber from '@/components/motion/RollingNumber';

import {
  bingeGlyph,
  calendarGlyph,
  clockGlyph,
  eyeGlyph,
  skippedGlyph,
  stopGlyph,
} from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import MarkSwap from '@/components/ui/icon/MarkSwap';
import cn from '@/lib/cn';

import type {
  LinePart,
  ProgressLine,
} from '@/lib/series/progress/progressLine';

/**
 * The progress line's words, one place for their spacing: 6px either side
 * of each "·", 4px from an icon to its text.
 */
const SEPARATOR = 'mx-1.5';
const ICON_GAP = 'gap-1';

const TEXT = 'text-caption font-medium text-white/60 tabular-nums';

/**
 * The facts stay on one line. Each after the first carries its "·" before
 * it and the row is one line tall and clipped, so a fact that doesn't fit
 * wraps out of sight with its "·", from the end: the airing "next Fri
 * Nov 20" goes first; the counts and the time left come before it.
 */
const FACTS = cn('flex h-5 min-w-0 flex-wrap overflow-hidden', TEXT);
const ITEM = 'whitespace-nowrap';
/**
 * Wide, the first fact follows the % ("76% · 312 watched"); under the bar
 * on a phone it starts its own line, so its "·" goes
 */
const FIRST_SEPARATOR = cn(SEPARATOR, '@max-md:hidden');

/** The watch-history chips' glyph look: one size, one stroke, 65% */
const GLYPH = 'shrink-0 opacity-65';

/** The stop glyph's outline, drawn as a plain glyph */
const STOP_GLYPH = { outline: stopGlyph.outline } as const;

/** Each fact's small line icon, on the line with skips */
const PART_ICON: Readonly<Record<LinePart['kind'], ReactNode>> = {
  allOut: null,
  count: null,
  left: (
    <Icon className={GLYPH} glyph={clockGlyph} size={11} strokeWidth={2.2} />
  ),
  next: (
    <Icon className={GLYPH} glyph={calendarGlyph} size={11} strokeWidth={2.2} />
  ),
  skipped: (
    <Icon className={GLYPH} glyph={skippedGlyph} size={11} strokeWidth={2.2} />
  ),
  // A state, as the wait's: the stop glyph beside the quiet text
  stopped: (
    <Icon className={GLYPH} glyph={STOP_GLYPH} size={11} strokeWidth={2.2} />
  ),
  toWatch: null,
  // A state, not a button: the binge glyph beside the quiet text
  waiting: (
    <Icon className={GLYPH} glyph={bingeGlyph} size={11} strokeWidth={2.2} />
  ),
  watched: (
    <Icon
      active
      className={GLYPH}
      glyph={eyeGlyph}
      size={11}
      strokeWidth={2.2}
    />
  ),
};

const WITH_ICON = cn('inline-flex items-center align-[-1px]', ICON_GAP);

/** A fact and the "·" before it (`separator`: its class; none for a lead) */
function Fact({
  children,
  separator,
}: Readonly<{ children: ReactNode; separator: string | null }>) {
  return (
    <span className={ITEM} data-fact>
      {separator === null ? null : <span className={separator}>·</span>}
      {children}
    </span>
  );
}

/** The words, and on a phone their short form where it differs */
function Words({ part }: Readonly<{ part: LinePart }>) {
  if (!part.short) {
    return part.text;
  }
  return (
    <>
      <span className="@max-md:hidden">{part.text}</span>
      <span className="hidden @max-md:inline">{part.short}</span>
    </>
  );
}

function PartText({ part }: Readonly<{ part: LinePart }>) {
  if (!part.icon) {
    return <Words part={part} />;
  }
  return (
    <span className={WITH_ICON}>
      {PART_ICON[part.kind]}
      <span>
        <Words part={part} />
      </span>
    </span>
  );
}

/**
 * The tail keeps one place in the line: B swaps "all 10 out Fri Dec 18"
 * and the quiet "Waiting for all 10" in it, Q "Stopped at S02E03 · Dec
 * 2026" (the shared swap)
 */
const isTail = (part: LinePart) =>
  part.kind === 'allOut' || part.kind === 'waiting' || part.kind === 'stopped';

const PERCENT = cn('whitespace-nowrap', TEXT, 'font-medium text-white/80');

/*
 * The line's words are hidden from assistive tech: each place carries
 * `line.label`, the same facts in words ("46 hours" for "46h").
 */

/** The finish's roll: from the share before it, to 100 (keyed, plays once) */
export type PercentRoll = Readonly<{ key: number; from: number }>;

/** "76%"; with `roll`, the digits roll up to "100%" */
export function LinePercent({
  line,
  roll,
}: Readonly<{ line: ProgressLine; roll?: PercentRoll | null }>) {
  return (
    <b aria-hidden="true" className={PERCENT}>
      {roll ? (
        <>
          <RollingNumber from={roll.from} key={roll.key} value={line.share} />%
        </>
      ) : (
        line.percent
      )}
    </b>
  );
}

/** "312 watched · 68 skipped · 46h left", the same words at every width */
export function LineFacts({ line }: Readonly<{ line: ProgressLine }>) {
  return (
    <span aria-hidden="true" className={FACTS}>
      {line.parts.map((part, index) => (
        <Fact
          key={isTail(part) ? 'tail' : part.kind}
          separator={index === 0 ? FIRST_SEPARATOR : SEPARATOR}
        >
          {isTail(part) ? (
            <MarkSwap swapKey={part.kind}>
              <PartText part={part} />
            </MarkSwap>
          ) : (
            <PartText part={part} />
          )}
        </Fact>
      ))}
    </span>
  );
}

/**
 * Signed out, the series' size in the line's place ("47 episodes · 26h 51m
 * in all"); the button's label says it too.
 */
export function SizeFacts({
  facts,
}: Readonly<{ facts: ReadonlyArray<string> }>) {
  return (
    <span aria-hidden="true" className={FACTS}>
      {facts.map((fact, index) => (
        <Fact key={fact} separator={index === 0 ? null : SEPARATOR}>
          {fact}
        </Fact>
      ))}
    </span>
  );
}
