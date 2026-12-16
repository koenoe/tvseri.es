import type { BecauseYouWatched, PickReason } from '@tvseri.es/schemas';

import { GLYPH_BY_NAME } from '@/components/ui/icon/glyphByName';
import type { Glyph } from '@/components/ui/icon/types';
import { FACT_ICON } from '@/components/ui/meta/factIcon';
import Row from '@/components/ui/row/Row';
import CaptionFacts from '@/components/ui/tile/caption/CaptionFacts';
import PosterTile from '@/components/ui/tile/PosterTile';

import WatchedOverlay from '@/components/ui/tile/WatchedOverlay';
import { becauseYouWatchedTitle } from '@/lib/home/homeCopy';
import { becauseSubtitle, reasonLine } from '@/lib/home/personalFormat';

/** A reason's glyph: the icon its fact carries in the app's answer */
const REASON_GLYPH = (kind: PickReason['kind']): Glyph =>
  GLYPH_BY_NAME[FACT_ICON[kind]];

export default function BecauseYouWatchedRow({
  data,
}: Readonly<{ data: BecauseYouWatched }>) {
  const { source } = data;
  if (!source) {
    return null;
  }
  const title = becauseYouWatchedTitle(source.title);
  const subtitle = becauseSubtitle(source.from);
  return (
    <Row
      id="because-you-watched"
      look="home"
      name="because-you-watched"
      subtitle={subtitle}
      title={title}
    >
      {data.items.map(({ reason, series }) => {
        const line = reasonLine(reason, source.title);
        const facts = [{ glyph: REASON_GLYPH(reason.kind), text: line }];
        const overlay = <WatchedOverlay id={series.id} />;
        return (
          <PosterTile
            id={series.id}
            key={series.id}
            overlay={overlay}
            poster={series.posterImage}
            slug={series.slug}
            title={series.title}
          >
            <CaptionFacts facts={facts} />
          </PosterTile>
        );
      })}
    </Row>
  );
}
