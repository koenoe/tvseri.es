import type { BecauseYouWatched, PickReason } from '@tvseri.es/schemas';

import {
  networkGlyph,
  tagGlyph,
  variantBurstGlyph,
} from '@/components/ui/icon/glyphs';
import type { Glyph } from '@/components/ui/icon/types';
import Row from '@/components/ui/row/Row';
import CaptionFacts from '@/components/ui/tile/caption/CaptionFacts';
import PosterTile from '@/components/ui/tile/PosterTile';

import WatchedOverlay from '@/components/ui/tile/WatchedOverlay';
import { becauseYouWatchedTitle } from '../homeCopy';
import { becauseSubtitle, reasonLine } from './format';

/** The icon per reason: network, tag, sparkle */
const REASON_GLYPH: Readonly<Record<PickReason['kind'], Glyph>> = {
  keyword: tagGlyph,
  network: networkGlyph,
  recommendation: variantBurstGlyph,
};

/**
 * "Because you watched Severance": the shared poster
 * row, "Your favourite, minus what you've seen" beside the title, and under
 * each poster why it is here ("Apple TV, like Severance").
 */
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
        const facts = [{ glyph: REASON_GLYPH[reason.kind], text: line }];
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
