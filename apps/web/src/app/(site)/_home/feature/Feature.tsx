import type { Feature as FeatureData } from '@tvseri.es/schemas';

import Countdown from '../premieres/Countdown';
import FromTheArchive from './archive/FromTheArchive';
import DidYouKnow from './didYouKnow/DidYouKnow';
import SeasonInStills from './stills/SeasonInStills';

/**
 * None has a title above it: each is headed by its label (`MomentLabel`),
 * inside its card or as its first line.
 */
export default function Feature({
  feature,
}: Readonly<{ feature: FeatureData }>) {
  switch (feature.kind) {
    case 'stills':
      return <SeasonInStills feature={feature} />;
    case 'archive':
      return <FromTheArchive feature={feature} />;
    case 'did-you-know':
      return feature.facts.length > 0 ? <DidYouKnow feature={feature} /> : null;
    case 'countdown':
      return <Countdown premieres={feature.premieres} />;
  }
}
