import type { ConnectedPath } from '@tvseri.es/schemas';

import { routeGlyph } from '@/components/ui/icon/glyphs';
import { PAGE_COLUMN } from '@/components/ui/page/pageColumn';
import MomentLabel from '@/components/ui/title/MomentLabel';
import { pathTitle } from '@/lib/home/connectedByCopy';
import { TOY_TITLE } from '@/lib/home/homeCopy';
import { endOf, startOf } from '@/lib/home/viewerPaths';
import { MomentFrame } from '../../feature/Moment';
import Chain from './Chain';
import { CONNECTED_CARD, PATH_LABEL } from './layout';
import PathSwitcher from './PathSwitcher';

const titleOf = (path: ConnectedPath) =>
  pathTitle(startOf(path)?.title ?? '', endOf(path)?.title ?? '');

/**
 * No title above the block: the card's head starts with its label (the
 * section's heading). The chains are rendered here; the switcher island only
 * says which one shows.
 */
export default function ConnectedBy({
  paths,
}: Readonly<{ paths: ReadonlyArray<ConnectedPath> }>) {
  const titles = paths.map(titleOf);
  const chains = paths.map((path, index) => (
    <Chain key={titles[index]} path={path} />
  ));
  const label = (
    <MomentLabel
      className={PATH_LABEL}
      glyph={routeGlyph}
      title={TOY_TITLE['connected-by']}
    />
  );
  return (
    <MomentFrame name="toy">
      <div className={PAGE_COLUMN}>
        <section
          aria-label={TOY_TITLE['connected-by']}
          className={CONNECTED_CARD}
        >
          <PathSwitcher chains={chains} label={label} titles={titles} />
        </section>
      </div>
    </MomentFrame>
  );
}
