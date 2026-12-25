// @vitest-environment jsdom
import { render } from '@testing-library/react';
import fc from 'fast-check';
import { afterEach, describe, expect, it } from 'vitest';

import {
  ownerLanesOf,
  placeOwnerLanes,
  placeVisitorLanes,
  stackOf,
  visitorLanesOf,
} from '@/lib/profile/lanePlacement';
import { laneGhostRules } from './laneGhostRules';
import {
  type DrawnBlock,
  EMPTY_LINE,
  LANE_ROW_HEIGHTS,
  type LaneRow,
  laneHeight,
  ownerLaneBlocks,
  SEASON_LINE,
  visitorLaneBlocks,
} from './laneHeights';
import { OwnerLanesSkeleton } from './OwnerLanes';
import { overviewArb } from './testing/overviewArb';
import { VisitorLanesSkeleton } from './VisitorLanes';

const RUNS = { numRuns: 60, seed: 20261223 };

const sheet = document.createElement('style');

/** The rules as the browser reads them; jsdom knows no Tailwind, and no widths */
function adopt(rules: string, wide: boolean) {
  const fitted = rules.replace(
    /@media \(min-width:80rem\)\{((?:[^{}]*\{[^}]*\})*)\}/g,
    (_, inner) => (wide ? inner : ''),
  );
  sheet.textContent = `.hidden{display:none}.contents{display:contents}${fitted}`;
  document.head.append(sheet);
}

afterEach(() => sheet.remove());

const styleOf = (element: Element) => window.getComputedStyle(element);
const shown = (element: Element) => styleOf(element).display !== 'none';
const px = (value: string) => Number.parseFloat(value) || 0;

/** What the placeholder of a block draws, read off its elements */
function drawnIn(ghost: Element): Omit<DrawnBlock, 'words'> {
  const part = (name: string) => ghost.querySelector(`[data-ghost=${name}]`);
  const visible = (name: string) => {
    const element = part(name);
    return Boolean(element && shown(element));
  };
  const under = part('body') ?? ghost;
  const empty = styleOf(under).display === 'block';
  const rowOf = (row: Element): LaneRow => {
    const { height, marginTop } = styleOf(row);
    if (px(height) === LANE_ROW_HEIGHTS.later) {
      expect([...row.children].some(shown)).toBe(false);
      return px(marginTop) > 0 ? 'first-later' : 'later';
    }
    if (px(height) === LANE_ROW_HEIGHTS.season) {
      return 'season';
    }
    return part('next') && !visible('next') ? 'no-next' : 'typical';
  };
  const column = part('seasons');
  const body = {
    empty,
    lines: empty ? ((px(styleOf(under).height) / EMPTY_LINE) as 1 | 2) : 1,
    more: !empty && visible('more'),
    name: ghost.getAttribute('data-placeholder') as DrawnBlock['name'],
    rows: empty
      ? []
      : [...(part('rows')?.children ?? [])].filter(shown).map(rowOf),
    seasons: !empty && column ? px(styleOf(column).height) / SEASON_LINE : 0,
  };
  return { ...body, height: laneHeight(body) };
}

const orderOf = (element: Element, pseudo?: string) =>
  px(window.getComputedStyle(element, pseudo).order);

/** The placeholders of each lane, top to bottom: the `::before` is where the first ends */
function lanesIn(container: Element) {
  const [box] = container.querySelectorAll('[data-ghost=lanes]');
  if (!box) {
    throw new Error('No lanes');
  }
  const ghosts = [...box.querySelectorAll('[data-placeholder]')].sort(
    (one, other) => orderOf(one) - orderOf(other),
  );
  const end = orderOf(box, '::before');
  return [
    ghosts.filter((ghost) => orderOf(ghost) < end),
    ghosts.filter((ghost) => orderOf(ghost) > end),
  ];
}

const nameOf = (ghost: Element) => ghost.getAttribute('data-placeholder');

describe('the lanes’ placeholder, fitted to what a profile had last (overview-2)', () => {
  it('stands as the owner’s blocks stood: the same lanes, order and heights', () => {
    const { container } = render(<OwnerLanesSkeleton />);
    fc.assert(
      fc.property(overviewArb, (overview) => {
        const blocks = ownerLaneBlocks(overview);
        const lanes = ownerLanesOf(placeOwnerLanes(blocks), blocks);
        adopt(laneGhostRules(blocks, lanes), true);
        const ghosts = lanesIn(container);
        expect(ghosts.map((lane) => lane.map(nameOf))).toEqual(lanes);
        const drawn = new Map(
          ghosts
            .flat()
            .map(drawnIn)
            .map((block) => [block.name, block]),
        );
        for (const block of blocks) {
          expect(drawn.get(block.name)?.empty).toBe(block.empty);
          expect(drawn.get(block.name)?.height).toBe(block.height);
        }
      }),
      RUNS,
    );
  });

  it('stands as a visitor’s three stood', () => {
    const { container } = render(<VisitorLanesSkeleton />);
    const rowsArb = fc.record({
      also: fc.nat(6),
      both: fc.nat(12),
      split: fc.nat(2),
      username: fc.string({ maxLength: 33, minLength: 2 }),
    });
    fc.assert(
      fc.property(rowsArb, (rows) => {
        const blocks = visitorLaneBlocks(rows);
        const lanes = visitorLanesOf(placeVisitorLanes(blocks));
        adopt(laneGhostRules(blocks, lanes), true);
        const ghosts = lanesIn(container);
        expect(ghosts.map((lane) => lane.map(nameOf))).toEqual(lanes);
        for (const ghost of ghosts.flat()) {
          const block = blocks.find(({ name }) => name === nameOf(ghost));
          expect(drawnIn(ghost).height).toBe(block?.height);
        }
      }),
      RUNS,
    );
  });

  it('says an empty block’s own words, whatever a title or a name holds', () => {
    const { container } = render(<VisitorLanesSkeleton />);
    const username = 'a"b\\c</style>\n}é';
    const rows = { also: 0, both: 0, split: 0, username };
    const blocks = visitorLaneBlocks(rows);
    const lanes = visitorLanesOf(placeVisitorLanes(blocks));
    const rules = laneGhostRules(blocks, lanes);
    expect(rules).not.toContain('</');
    adopt(rules, true);
    const body = container.querySelector(
      '[data-placeholder=also-watching] [data-ghost=body]',
    );
    const text = window.getComputedStyle(body as Element, '::after').content;
    // jsdom hands the string back with only its quotes, backslashes and new lines escaped
    const read = text
      .slice(1, -1)
      .replace('\\a ', '\n')
      .replace(/\\(["\\])/g, '$1');
    expect(read).toBe(`Nothing else ${username} has going.`);
  });

  it('stands in the stack as the blocks do, with the same rows', () => {
    const { container } = render(<OwnerLanesSkeleton />);
    fc.assert(
      fc.property(overviewArb, (overview) => {
        const blocks = ownerLaneBlocks(overview);
        const lanes = ownerLanesOf(placeOwnerLanes(blocks), blocks);
        adopt(laneGhostRules(blocks, lanes), false);
        const stack = [
          ...container.querySelectorAll('[data-placeholder]'),
        ].sort((one, other) => orderOf(one) - orderOf(other));
        expect(stack.map(nameOf)).toEqual(stackOf(blocks));
        for (const ghost of stack) {
          const block = blocks.find(({ name }) => name === nameOf(ghost));
          expect(drawnIn(ghost).rows).toEqual(block?.rows);
        }
      }),
      { ...RUNS, numRuns: 30 },
    );
  });
});
