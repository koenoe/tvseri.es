import { hasEnoughPosters } from '@tvseri.es/constants';

import { getGoDeeper } from '@/app/(site)/_discover/data/goDeeper';
import {
  DEFAULT_LOGO_RATIO,
  getNetworkDetails,
} from '@/app/(site)/_discover/data/network';
import Row from '@/components/ui/row/Row';
import RowError from '@/components/ui/row/RowError';
import { GHOST_LOOK } from '@/components/ui/row/RowGhosts';
import RowLink from '@/components/ui/row/RowLink';
import { isUnavailable } from '@/lib/cache/unavailable';
import { pluralCapped } from '@/lib/format/text';
import landingPath from '@/lib/routing/landingPath';
import { withYear } from '../_data/hubShow';
import EssentialsTitle from './EssentialsTitle';
import HubPoster from './HubPoster';

export const ESSENTIALS_ID = 'essentials';

const LOGO_GHOST = `inline-block h-4.25 w-17 rounded-4 md:h-5 md:w-20 ${GHOST_LOOK.loading}`;

/**
 * The title while the row loads: the logo's place (its 20px line, 17 on a
 * phone, at a typical width) on the words' baseline, then "Essentials"
 */
export function EssentialsTitleGhost() {
  return (
    <span className="inline-flex items-baseline gap-2.5 md:gap-3">
      <span aria-hidden className={LOGO_GHOST} />
      Essentials
    </span>
  );
}

/**
 * Today's network Essentials: the white network logo +
 * "Essentials" as the row title, the logo's bottom on the text baseline;
 * the logo and "All 244 shows" open the network's landing. The network
 * rotates by day (API).
 */
export default async function Essentials() {
  const goDeeper = await getGoDeeper();
  if (isUnavailable(goDeeper)) {
    return (
      <RowError
        caption="hub"
        id={ESSENTIALS_ID}
        look="hubPoster"
        state="unavailable"
        title="Essentials"
      />
    );
  }
  const { essentials } = goDeeper;
  const { network } = essentials;
  // the API leaves out a row under three posters; an older cached day too
  if (!hasEnoughPosters(essentials.items.length)) {
    return null;
  }
  const found = await getNetworkDetails(network.id);
  // without the logo, the name is the title
  const details = isUnavailable(found) ? null : found;
  const logo = details?.logo ?? null;
  const silhouette = details?.logoSilhouette ?? true;
  // the logo's own ratio (read from the file) sizes its box before it loads,
  // so "Essentials" never moves; 4:1 when unknown
  const ratio = details?.logoRatio ?? DEFAULT_LOGO_RATIO;
  const href = landingPath('network', network.slug);
  const titleContent = (
    <EssentialsTitle
      href={href}
      logo={logo}
      name={network.name}
      ratio={ratio}
      silhouette={silhouette}
    />
  );
  const allLabel = `All ${pluralCapped(essentials.total, 'series', 'series')}`;
  // phones: the logo and "Essentials" fill the line, so the pill steps aside
  const all = (
    <RowLink className="max-md:hidden" href={href} label={allLabel} />
  );
  const title = `${network.name} Essentials`;
  return (
    <Row
      actions={all}
      id={ESSENTIALS_ID}
      look="hubPoster"
      name={ESSENTIALS_ID}
      title={title}
      titleContent={titleContent}
    >
      {essentials.items.map((show) => {
        const dated = withYear(show);
        return <HubPoster key={show.id} show={dated} />;
      })}
    </Row>
  );
}
