import { calendarGlyph } from '@/components/ui/icon/glyphs';
import CaptionFacts from '@/components/ui/tile/caption/CaptionFacts';
import PosterCaption from '@/components/ui/tile/caption/PosterCaption';
import PosterTile from '@/components/ui/tile/PosterTile';
import WatchedOverlay from '@/components/ui/tile/WatchedOverlay';
import type { HubShow } from '../_data/hubShow';

/** Essentials' posters: seven across 1216 on desktop, 112 wide on a phone */
const SIZES = '(min-width: 768px) 160px, 112px';

/**
 * A poster in the hub (Essentials): the poster, its title and year, at
 * every width
 */
export default function HubPoster({ show }: Readonly<{ show: HubShow }>) {
  const overlay = <WatchedOverlay id={show.id} />;
  const facts = [{ glyph: calendarGlyph, text: String(show.year ?? '') }];
  return (
    <PosterTile
      id={show.id}
      overlay={overlay}
      poster={show.poster}
      sizes={SIZES}
      slug={show.slug}
      title={show.title}
    >
      <PosterCaption title={show.title}>
        <CaptionFacts facts={facts} />
      </PosterCaption>
    </PosterTile>
  );
}
