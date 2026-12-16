import type { StatsProviderItem } from '@tvseri.es/schemas';
import { plural } from '@tvseri.es/utils';
import { fitNames, withMore } from '@/lib/text/fitNames';
import { isStore } from '@/lib/watchProviders/streamingServices';

export type ProviderInput = StatsProviderItem;

/** A service from the profile's list (`user.watchProviders`) */
export type ListedService = Readonly<{
  id: number;
  name: string;
  logo: string;
}>;

/**
 * Where a service's plays came from: synced (a streaming sync or Plex), or
 * else whether it's in the profile's own list.
 */
export type ServiceStatus = 'synced' | 'listed' | 'unlisted';

/**
 * A service's status as the Services lane words it, on the web and in the
 * app: `long` from md, `short` on a phone. Synced says no name: the row
 * already names the service.
 */
export const serviceStatusWords = (
  status: ServiceStatus | 'unused',
  username: string,
): Readonly<{ long: string; short: string }> => {
  switch (status) {
    case 'synced':
      return { long: 'Synced', short: 'Synced' };
    case 'listed':
      return { long: `In ${username}’s services`, short: 'Listed' };
    case 'unlisted':
      return { long: `Not in ${username}’s services`, short: 'Not listed' };
    default:
      return { long: 'Listed, not used', short: 'Unused' };
  }
};

export type UsedService = Readonly<{
  key: string;
  name: string;
  logo: string | null;
  /** "Billions, Barry, The Pitt and 30 more", "Bought, not streamed"; null: no line */
  line: string | null;
  /** "33 series" */
  shows: string;
  /** Width of the bar, in percent of the top service (one decimal) */
  bar: number;
  status: ServiceStatus;
}>;

/** A listed service with nothing logged in the year: dimmed */
export type UnusedService = Readonly<{
  key: string;
  name: string;
  logo: string | null;
  line: string;
}>;

export type Services = Readonly<{
  /** Services used in the year (the lane's badge) */
  count: number;
  used: ReadonlyArray<UsedService>;
  unused: ReadonlyArray<UnusedService>;
}>;

const normal = (name: string) => name.trim().toLowerCase();

/** The desktop column the line sits in (230px) */
const SERIES_LINE_PX = 230;

/**
 * "Billions, Barry, The Pitt and 30 more": the provider's top series (at
 * most 3, from the API), as many as fit the column, then how many more
 * there are, so the line never clips. Null without names.
 */
export function seriesLine(
  series: ProviderInput['series'],
  count: number,
): string | null {
  if (series.length === 0) {
    return null;
  }
  return fitNames(
    series.map((item) => item.title),
    (shown) => withMore(shown, count),
    { maxWidth: SERIES_LINE_PX },
  );
}

const percent = (value: number) => Math.round(value * 1000) / 10;

/**
 * "Services": the providers the year's series were watched on, the most
 * used first, each against the profile's list; then the listed services that
 * weren't used.
 */
export function buildServices(
  providers: ReadonlyArray<ProviderInput>,
  listed: ReadonlyArray<ListedService>,
  year: number,
): Services {
  const listedNames = new Set(listed.map((service) => normal(service.name)));
  const sorted = providers
    .filter((provider) => provider.count > 0)
    .slice()
    .sort((a, b) => b.count - a.count);
  const top = sorted[0]?.count ?? 0;
  const used = sorted.map((provider): UsedService => {
    const name = normal(provider.name);
    // Plex by name too: a stats answer cached before `synced` lacks it
    const status: ServiceStatus =
      provider.synced || name === 'plex'
        ? 'synced'
        : listedNames.has(name)
          ? 'listed'
          : 'unlisted';
    return {
      bar: percent(provider.count / top),
      key: provider.name,
      line: isStore(provider)
        ? 'Bought, not streamed'
        : seriesLine(provider.series, provider.count),
      logo: provider.logo,
      name: provider.name,
      shows: plural(provider.count, 'series'),
      status,
    };
  });
  const usedNames = new Set(sorted.map((provider) => normal(provider.name)));
  const unused = listed
    .filter((service) => !usedNames.has(normal(service.name)))
    .map(
      (service): UnusedService => ({
        key: service.name,
        line: `Nothing logged in ${year}`,
        logo: service.logo || null,
        name: service.name,
      }),
    );
  return { count: used.length, unused, used };
}
