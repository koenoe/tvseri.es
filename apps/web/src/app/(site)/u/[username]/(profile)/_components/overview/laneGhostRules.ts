import {
  GAP,
  type Lanes,
  laneEnds,
  stackOf,
} from '@/lib/profile/lanePlacement';
import {
  type DrawnBlock,
  EMPTY_LINE,
  LANE_ROW_HEIGHTS,
  type LaneName,
  SEASON_LINE,
} from './laneHeights';

/** Tailwind's `xl`, where the blocks stand in two lanes */
const TWO_LANES = '(min-width:80rem)';

/** Between the tickets and the first Later row: the divider and its gap */
const LATER_DIVIDER = LANE_ROW_HEIGHTS['first-later'] - LANE_ROW_HEIGHTS.later;

const mark = (ghost: string) => `[data-ghost=${ghost}]`;
const HIDE = '{display:none}';

/** The two lanes' box is this much taller than they are, so no block wraps for a pixel */
const SLACK = 99;

/** Quoted for CSS: a title may hold a quote, and never ends the string or a `<style>` */
const quoted = (text: string) =>
  `"${text.replace(/["\\<]|\p{Cc}/gu, (char) => `\\${char.codePointAt(0)?.toString(16)} `)}"`;

const white = (alpha: string) => `rgb(255 255 255/${alpha})`;
const bar = (box: string) =>
  `linear-gradient(${white('.05')} 0 0) ${box} no-repeat`;
/** A bar across each line of the words, as `TextGhost`'s */
const BAR = `background:${bar('center/100% .75em')};-webkit-box-decoration-break:clone;box-decoration-break:clone;color:transparent`;

/**
 * An empty block's line in the place of its rows (`EmptyState line`): its own
 * words, unseen, so it wraps where the loaded one does. Below 1280px it is a
 * card with a disc, the title a line of its own; from there one text.
 */
const emptyLook = (body: string) =>
  [
    `${body}{display:block;align-content:center;min-height:88px;padding:14px 16px 14px 66px;border-radius:12px;background:radial-gradient(circle at 34px 50%,${white('.06')} 18px,transparent 18.5px) ${white('.03')};font-size:12px;line-height:20px}`,
    `${body}>*${HIDE}`,
    // the 4px under the title are in its line
    `${body}:before{white-space:pre-line;font-size:14px;font-weight:600;line-height:28px;${BAR}}`,
    `${body}:after{${BAR}}`,
    `@media ${TWO_LANES}{${body}{min-height:0;padding:0;background:none;line-height:${EMPTY_LINE}px}${body}:before{margin-right:8px;white-space:normal;font-size:12px;line-height:${EMPTY_LINE}px}}`,
  ].join('');

/** A ticket's place as the `LaterRow` it was: the poster, the title and its line */
const LATER_ROW = `display:block;height:${LANE_ROW_HEIGHTS.later}px;border-radius:12px;background:${bar('14px 50%/40px 60px')},${bar('70px 22px/128px 11px')},${bar('70px 60px/144px 9px')},${white('.04')}`;

const BOX = mark('lanes');
const at = (name: string) => `${BOX} [data-placeholder=${name}]`;

/**
 * CSS that fits the lanes' placeholders to these blocks: each in its place in
 * the stack, and in its lane from 1280px, the empty ones as their line, the
 * full ones with as many rows, their Show all only where they had it. What a
 * profile drew this time is its placeholder's next time (`persistLanesHint`),
 * so nothing moves unless something changed. The marks are `laneGhosts.ts`'s.
 *
 * CSS can't move a block to the other lane's box, so the two boxes give way
 * (`contents`) and the blocks fill a column that wraps where the first lane
 * ends: at the `::before`, a whole column of its own without a width.
 */
export function laneGhostRules<Name extends LaneName>(
  blocks: ReadonlyArray<DrawnBlock<Name>>,
  lanes: Lanes<Name>,
): string {
  const [first, second] = lanes;
  const placeAt = (names: ReadonlyArray<Name>, from: number) =>
    names.map((name, index) => `${at(name)}{order:${from + index}}`);
  const tall = Math.max(...laneEnds(lanes, blocks)) - GAP;
  const wide = [
    `${BOX}{display:flex;flex-flow:column wrap;align-content:start;gap:${GAP}px ${GAP / 2}px;height:${tall + SLACK}px;margin-bottom:-${SLACK}px}`,
    `${BOX}>*{display:contents}`,
    `${BOX}:before{content:"";order:${first.length};flex:0 0 100%}`,
    `${BOX}>*>*{flex:none;width:calc(50% - ${GAP / 2}px)}`,
    ...placeAt(first, 0),
    ...placeAt(second, first.length + 1),
  ].join('');
  const stack = placeAt(stackOf(blocks), 0).join('');
  return `${fitGhosts(blocks, at)}${stack}@media ${TWO_LANES}{${wide}}`;
}

/**
 * CSS that fits each block's placeholder, found by `under`, to what the block
 * draws: the rows of a full one, the line of an empty one
 */
export function fitGhosts(
  blocks: ReadonlyArray<DrawnBlock>,
  under: (name: LaneName) => string,
): string {
  const empty = blocks.flatMap((block) =>
    block.empty ? [`${under(block.name)} ${mark('body')}`] : [],
  );
  const look = empty.length === 0 ? '' : emptyLook(`:is(${empty.join()})`);
  const fits = blocks.map((block) => fitGhost(block, under(block.name)));
  return `${look}${fits.join('')}`;
}

function fitGhost(
  { empty, lines, more, rows, seasons, words }: DrawnBlock,
  block: string,
): string {
  if (empty) {
    const body = `${block} ${mark('body')}`;
    return [
      `${block} ${mark('full')}${HIDE}`,
      `${body}:before{content:${quoted(`${words.title}\n`)}}`,
      `${body}:after{content:${quoted(words.sub)}}`,
      `@media ${TWO_LANES}{${body}{height:${lines * EMPTY_LINE}px}}`,
    ].join('');
  }
  const list = `${block} ${mark('rows')}`;
  const rules = [`${list}>:nth-child(n+${rows.length + 1})${HIDE}`];
  if (!more) {
    rules.push(`${block} ${mark('more')}${HIDE}`);
  }
  if (seasons > 0) {
    const column = `${block} ${mark('seasons')}`;
    rules.push(
      `${column}{height:${seasons * SEASON_LINE}px}${column}>:nth-child(n+${seasons + 1})${HIDE}`,
    );
  }
  rows.forEach((row, index) => {
    const nth = `${list}>:nth-child(${index + 1})`;
    if (row === 'season') {
      rules.push(`${nth}{display:grid;height:${LANE_ROW_HEIGHTS.season}px}`);
    } else if (row === 'no-next') {
      rules.push(`${block} ${mark('next')}${HIDE}`);
    } else if (row !== 'typical') {
      const divider = row === 'first-later' ? LATER_DIVIDER : 0;
      rules.push(`${nth}>*${HIDE}${nth}{margin-top:${divider}px;${LATER_ROW}}`);
    }
  });
  return rules.join('');
}
