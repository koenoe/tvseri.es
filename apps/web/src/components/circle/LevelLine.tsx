import type { TasteLevel } from '@tvseri.es/schemas';
import type { ReactNode } from 'react';
import LevelMeter from '@/components/ui/meter/LevelMeter';
import { LEVELS, levelLine } from '@/lib/circle/levels';
import { LINE, ROW_LINE } from './rowBoxes';

const LEVEL_LINE = `${ROW_LINE} text-white/60 ${LINE.level}`;

/**
 * A person row's level line: the meter, "Super match" in the level's
 * colour, then what the row adds (`children`: your own Circle's one-line
 * reason; Your circle's sheet adds nothing)
 */
export default function LevelLine({
  children,
  level,
}: Readonly<{ children?: ReactNode; level: TasteLevel | null }>) {
  const levelClass = level ? LEVELS[level].text : 'text-white/80';
  const levelWord = `shrink-0 font-semibold ${levelClass}`;
  return (
    <div className={LEVEL_LINE}>
      <LevelMeter level={level} size="row" />
      <b className={levelWord}>{levelLine(level)}</b>
      {children}
    </div>
  );
}
