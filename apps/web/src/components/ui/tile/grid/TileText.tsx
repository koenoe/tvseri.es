import Icon from '@/components/ui/icon/Icon';
import type { TileView } from '@/lib/profile/tileView';
import { FACT_GLYPH } from './factGlyphs';

const FACT = 'inline-flex min-w-0 max-w-full items-center gap-1.5';
const FACT_AT_END = `${FACT} ml-auto`;

/** The tile's title and its one meta line (a Library tile's, a landing's) */
export default function TileText({
  tile,
}: Readonly<{ tile: Pick<TileView, 'code' | 'meta' | 'title'> }>) {
  return (
    <span className="flex min-w-0 flex-col gap-1">
      <span className="truncate text-meta font-semibold text-white md:text-[14px]">
        {tile.title}
      </span>
      {/* one line: a fact that doesn't fit beside the ones before it wraps
          to another line the row clips away (drops whole, never "11 to…");
          a fact wider than the whole line ends with an ellipsis. The
          lines stack upwards (`wrap-reverse`), so a dropped fact's box stays
          inside the tile, never below the grid */}
      <span className="flex h-5 min-w-0 flex-wrap-reverse content-start items-center gap-x-2 gap-y-8 overflow-clip text-[12px] leading-5 whitespace-nowrap text-white/60 md:gap-x-3 md:text-[13px]">
        {tile.code ? (
          <span className="inline-flex h-5 shrink-0 items-center rounded-6 bg-white/10 px-[5px] text-[11px] font-semibold text-white tabular-nums">
            {tile.code}
          </span>
        ) : null}
        {tile.meta.map((fact, index) => {
          const glyph = FACT_GLYPH[fact.kind];
          // beside the code badge the text ends on the poster's right edge
          const place = tile.code && index === 0 ? FACT_AT_END : FACT;
          return (
            <span className={place} key={fact.text}>
              {glyph ? (
                <Icon className="shrink-0" glyph={glyph} size={13} />
              ) : null}
              <span className="min-w-0 overflow-hidden text-ellipsis">
                {fact.text}
              </span>
            </span>
          );
        })}
      </span>
    </span>
  );
}
