import { MADE_FOR_MIN_NETWORKS } from '@tvseri.es/constants';
import type { CountryLandingFacts } from '@tvseri.es/schemas';

export type MadeForTab = Readonly<{
  key: string;
  label: string;
  networkId: number;
}>;

/**
 * The second section: "Made for" with a broadcaster switch when the
 * facts name networks (the API leaves `madeFor` empty below
 * `MADE_FOR_MIN_NETWORKS`), else "Best from {country}" without a switch (as for
 * Denmark).
 */
export type SecondRow =
  | Readonly<{ kind: 'made-for'; tabs: ReadonlyArray<MadeForTab> }>
  | Readonly<{ kind: 'best' }>;

export function secondRow(madeFor: CountryLandingFacts['madeFor']): SecondRow {
  if (madeFor.length < MADE_FOR_MIN_NETWORKS) {
    return { kind: 'best' };
  }
  return {
    kind: 'made-for',
    tabs: madeFor.map((network) => ({
      key: network.slug,
      label: network.name,
      networkId: network.id,
    })),
  };
}
