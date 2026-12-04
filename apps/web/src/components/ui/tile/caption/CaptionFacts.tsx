import CodeBadge from '@/components/ui/button/CodeBadge';
import Icon from '@/components/ui/icon/Icon';
import type { Glyph, ToggleGlyph } from '@/components/ui/icon/types';
import cn from '@/lib/cn';
import {
  CAPTION_FACT_GAP,
  CAPTION_META_TYPE,
  CAPTION_TONE,
  type CaptionTone,
} from './captionStyles';

export type CaptionFact = Readonly<{
  /** 13px, 6px from its text; none draws the text alone */
  glyph?: Glyph | ToggleGlyph | null;
  text: string;
  /** What a screen reader reads instead of `text` ("Stopped at S03E02") */
  spoken?: string;
  /**
   * Words that need the whole line where a grid is three tiles to a
   * phone's row (below `sm`): the glyph goes there (a Library tile's "S05 ·
   * Mar 2027")
   */
  bare?: boolean;
}>;

const FACT = 'inline-flex min-w-0 max-w-full items-center gap-1.5';
const FACT_AT_END = `${FACT} ml-auto`;
/**
 * A bare fact's words take the whole line on a phone: its glyph and gap
 * are 19 of a 96px line at 375px, and "S04 · Mar 2027" needs 88
 */
const BARE_GLYPH = 'shrink-0 max-sm:hidden';

/**
 * A caption's one meta line, always 20px tall: 13px glyphs, 8px between
 * facts (12 from md), the facts' words on one line. A fact that doesn't fit
 * beside the ones before it wraps to another line the row clips away (it
 * drops whole, never "11 to…"); a fact wider than the whole line ends with
 * an ellipsis. The lines stack upwards (`wrap-reverse`), so a dropped fact's
 * box stays inside the tile, never below the grid. A fact with no text is
 * left out.
 *
 * With a `code` (S01E08) the badge leads and the first fact ends on the
 * poster's right edge.
 */
export default function CaptionFacts({
  code,
  facts,
  tone = 'dark',
}: Readonly<{
  code?: string | null;
  facts: ReadonlyArray<CaptionFact>;
  tone?: CaptionTone;
}>) {
  const classes = cn(
    'flex h-5 min-w-0 flex-wrap-reverse content-start items-center gap-y-8 overflow-clip whitespace-nowrap',
    CAPTION_FACT_GAP,
    CAPTION_META_TYPE,
    CAPTION_TONE[tone].meta,
  );
  const shown = facts.filter((fact) => fact.text !== '');
  return (
    <span className={classes}>
      {code ? <CodeBadge code={code} size="tile" /> : null}
      {shown.map((fact, index) => {
        const place = code && index === 0 ? FACT_AT_END : FACT;
        return (
          <span className={place} key={fact.text}>
            {fact.glyph ? (
              <Icon
                className={fact.bare ? BARE_GLYPH : 'shrink-0'}
                glyph={fact.glyph}
                size={13}
              />
            ) : null}
            <span
              aria-hidden={fact.spoken ? true : undefined}
              className="min-w-0 overflow-hidden text-ellipsis"
            >
              {fact.text}
            </span>
            {fact.spoken ? (
              <span className="sr-only">{fact.spoken}</span>
            ) : null}
          </span>
        );
      })}
    </span>
  );
}
