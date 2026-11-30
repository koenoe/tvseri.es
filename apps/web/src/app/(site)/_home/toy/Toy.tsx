import type { Toy as ToyData } from '@tvseri.es/schemas';

import ConnectedBy from './connected-by/ConnectedBy';
import VersusDeck from './versus/VersusDeck';
import WhatsOn from './whats-on/WhatsOn';
import WhereSet from './where-set/WhereSet';

/**
 * The toy of the day after Premieres: What's on,
 * Where are they set?, Connected by or Versus. Signed in, "If you liked X" takes the
 * slot on alternate days (`IfYouLiked`, chosen by `ToySection`). What it
 * draws is the page's plan (`rows.ts`): signed in, Connected by from the
 * viewer's own show and Versus with pairs new to them.
 */
export default function Toy({ toy }: Readonly<{ toy: ToyData }>) {
  switch (toy.kind) {
    case 'whats-on':
      return toy.channels.length > 0 ? (
        <WhatsOn channels={toy.channels} />
      ) : null;
    case 'where-set':
      return toy.places.length > 0 ? (
        <WhereSet featured={toy.featured} places={toy.places} />
      ) : null;
    case 'connected-by':
      return toy.paths.length > 0 ? <ConnectedBy paths={toy.paths} /> : null;
    case 'versus':
      return toy.pairs.length > 0 ? <VersusDeck pairs={toy.pairs} /> : null;
  }
}
