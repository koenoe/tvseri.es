import { calendarGlyph } from '@/components/ui/icon/glyphs';
import MetaItem from '@/components/ui/meta/MetaItem';
import MetaRow from '@/components/ui/meta/MetaRow';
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
  return (
    <PosterTile
      id={show.id}
      overlay={overlay}
      poster={show.poster}
      sizes={SIZES}
      slug={show.slug}
      title={show.title}
    >
      <div className="flex min-w-0 flex-col md:gap-2">
        <span className="truncate text-meta font-semibold text-white md:text-body-sm">
          {show.title}
        </span>
        <MetaRow className="gap-3 text-caption">
          <MetaItem icon={calendarGlyph} iconSize={12}>
            {show.year ?? ''}
          </MetaItem>
        </MetaRow>
      </div>
    </PosterTile>
  );
}
