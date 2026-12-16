'use client';

import { type PointerEvent, useCallback } from 'react';

import ChartTable from '@/components/ui/chart/ChartTable';
import cn from '@/lib/cn';
import {
  cellLabel,
  type DayCounts,
  type HeatCell,
  MONTH_ROWS,
  monthGrids,
  STEP_FILLS,
  yearGrid,
} from '@/lib/stats/everydayModel';
import { monthName } from '@/lib/stats/weeks';
import {
  MONTH_CELL,
  MONTH_COLUMN,
  MONTH_FIT,
  MONTHS_FRAME,
  MONTHS_GRID,
} from './phoneMonths';
import YearFrame, { CELL, GAP, PITCH } from './YearFrame';

/**
 * The "Every day" drawings, drawn here from the year's counts (one number a
 * day): drawn on the server, the 730 squares were written twice, as HTML and
 * again in the page's payload, with a `<title>` each. Now the payload carries
 * the counts, the HTML the squares, and a square gets its tooltip when the
 * pointer reaches it.
 */
export default function DayHeatmaps({
  counts,
  username,
  year,
}: Readonly<{ counts: DayCounts; username: string; year: number }>) {
  return (
    <>
      <YearHeatmap counts={counts} username={username} year={year} />
      <PhoneMonths counts={counts} year={year} />
      <MonthTable counts={counts} year={year} />
    </>
  );
}

const HOVER =
  'shrink-0 [&_use]:transition-[fill] [&_use]:duration-120 hoverable:[&_use:hover]:fill-white';
const WEEKDAY_LABELS = ['Mon', '', 'Wed', '', 'Fri', '', 'Sun'] as const;

const WEEKDAYS = WEEKDAY_LABELS.map((name, index) => (
  <span className="self-center" key={index}>
    {name}
  </span>
));

function YearHeatmap({
  counts,
  username,
  year,
}: Readonly<{ counts: DayCounts; username: string; year: number }>) {
  const grid = yearGrid(year, counts);
  const label = `Episodes per day in ${year} for ${username}`;
  const drawing = (
    <Heatmap
      cells={grid.cells}
      columns={grid.columns}
      counts={counts}
      gap={GAP}
      label={label}
      rows={7}
      shape={YEAR_SQUARE}
      size={CELL}
      year={year}
    />
  );
  const months = grid.months.map((month) => (
    <MonthLabel column={month.column} key={month.label} label={month.label} />
  ));
  return (
    <YearFrame
      columns={grid.columns}
      drawing={drawing}
      months={months}
      weekdays={WEEKDAYS}
    />
  );
}

/** A month name over the week column its 1st falls in (14px per column) */
function MonthLabel({
  column,
  label,
}: Readonly<{ column: number; label: string }>) {
  const style = { left: column * PITCH };
  return (
    <span className="absolute top-0" style={style}>
      {label}
    </span>
  );
}

function PhoneMonths({
  counts,
  year,
}: Readonly<{ counts: DayCounts; year: number }>) {
  return (
    <div className={MONTHS_FRAME}>
      <div className={MONTHS_GRID}>
        {monthGrids(year, counts).map((month, index) => (
          <div className={MONTH_COLUMN} key={month.label}>
            <span className="text-caption text-white/60">{month.label}</span>
            <Heatmap
              cells={month.cells}
              className={MONTH_FIT}
              columns={7}
              counts={counts}
              defines={index === 0}
              gap={2}
              label={`${month.label} ${year}`}
              rows={MONTH_ROWS}
              shape={MONTH_SQUARE}
              size={MONTH_CELL}
              year={year}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * What the squares show, for screen readers (the drawings are images with a
 * name only): the episodes of each month
 */
function MonthTable({
  counts,
  year,
}: Readonly<{ counts: DayCounts; year: number }>) {
  const rows = monthGrids(year, counts).map((month, index) => ({
    episodes: month.cells.reduce(
      (sum, cell) => sum + (counts[cell.day] ?? 0),
      0,
    ),
    label: `${monthName(index)} ${year}`,
  }));
  return <ChartTable caption="Episodes per month" rows={rows} />;
}

/**
 * The square each day draws (`<use>`, so a day is its position only), by id:
 * one per size. The year defines its own; the phone's January defines the
 * months'. A page that keeps another Stats page mounted (a year switch, back
 * and forward) holds the same id twice; both are the same square.
 */
const YEAR_SQUARE = 'stats-day';
const MONTH_SQUARE = 'stats-day-sm';

/** The days of a step, so each step's fill is written once */
const byStep = (cells: ReadonlyArray<HeatCell>) =>
  STEP_FILLS.map((_, step) => cells.filter((cell) => cell.step === step));

/**
 * Blank days have no square. A square gets its tooltip (a `<title>`, "Sat Jan 4
 * · 4 episodes") the first time the pointer is on it.
 */
function Heatmap({
  cells,
  className,
  columns,
  counts,
  defines = true,
  gap,
  label,
  rows,
  shape,
  size,
  year,
}: Readonly<{
  cells: ReadonlyArray<HeatCell>;
  columns: number;
  /** Sizes the drawing to its box (a phone's month), where it may be narrower than drawn */
  className?: string;
  counts: DayCounts;
  /** Whether this drawing holds the square its size uses */
  defines?: boolean;
  gap: number;
  label: string;
  rows: number;
  shape: string;
  size: number;
  year: number;
}>) {
  const pitch = size + gap;
  const width = columns * pitch - gap;
  const height = rows * pitch - gap;
  const viewBox = `0 0 ${width} ${height}`;
  const href = `#${shape}`;
  const classes = cn(HOVER, className);
  // Named on demand, not in the HTML: 730 titles were a fifth of the block.
  // React never renders a square's children, so the title it gets stays;
  // its text is set on every visit, so new counts (a refresh) never leave
  // an old one.
  const name = useCallback(
    (event: PointerEvent<SVGSVGElement>) => {
      const square = event.target;
      if (!(square instanceof Element) || square.localName !== 'use') {
        return;
      }
      const col = Number(square.getAttribute('x')) / pitch;
      const row = Number(square.getAttribute('y')) / pitch;
      const cell = cells.find((item) => item.col === col && item.row === row);
      if (!cell) {
        return;
      }
      const title =
        square.querySelector('title') ??
        square.appendChild(document.createElementNS(SVG_NS, 'title'));
      title.textContent = cellLabel(year, cell.day, counts[cell.day] ?? 0);
    },
    [cells, counts, pitch, year],
  );
  return (
    <svg
      aria-label={label}
      className={classes}
      height={height}
      onPointerOver={name}
      role="img"
      viewBox={viewBox}
      width={width}
    >
      {defines ? (
        <defs>
          <rect height={size} id={shape} rx={3} width={size} />
        </defs>
      ) : null}
      {byStep(cells).map((stepCells, step) => (
        <g fill={STEP_FILLS[step]} key={step}>
          {stepCells.map((cell) => (
            <use
              href={href}
              key={cell.day}
              x={cell.col * pitch}
              y={cell.row * pitch}
            />
          ))}
        </g>
      ))}
    </svg>
  );
}

const SVG_NS = 'http://www.w3.org/2000/svg';
