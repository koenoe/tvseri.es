import 'server-only';

import { isUnavailable } from '@/lib/cache/unavailable';
import {
  COUNTRY_COPY,
  countryTitles,
  mostlyIn,
} from '@/lib/discover/country/countryCopy';
import { countryGround, isCountrySlug } from '@/lib/discover/country/look';
import { secondRow } from '@/lib/discover/country/madeFor';
import { countryRowLoaders } from '@/lib/discover/country/rows';
import { type CountryNames, countryNames } from '@/lib/discover/countryNames';
import { getLandingFacts } from '@/lib/discover/data/facts';
import { getWhereToStart } from '@/lib/discover/data/whereToStart';
import { fillStartSlots } from '@/lib/discover/landing/startSlots';

import { AppNotFound } from '../../appRoute';
import {
  countText,
  failedSection,
  landingHero,
  metaItems,
  rowSection,
  startSection,
  switchSection,
} from '../landingParts';
import { settled } from '../parts';
import type { LandingParts } from './types';

/** Rows of `countryRowLoaders` (0 is Where to start's picks) */
const ROW = { fresh: 2, second: 1 } as const;

const HEADING = {
  best: 'country-best',
  fresh: 'country-new',
  madeFor: 'country-made-for',
} as const;

/** Where to start (`CountryStart`): no row above it, so every slot is open */
async function countryStart(code: string) {
  const picks = await settled(getWhereToStart('country', code));
  return startSection(
    isUnavailable(picks) ? picks : fillStartSlots(picks, new Set()),
    {
      id: 'country-start',
      kickers: COUNTRY_COPY.startKickers,
      second: 'network',
    },
  );
}

/**
 * Made for with its broadcaster switch, or Best from below 3 networks,
 * then New from (`CountryRows`); both failed while the facts are down
 */
async function countryRows(names: CountryNames, slug: string) {
  const titles = countryTitles(names);
  const fresh = {
    icon: 'calendar',
    id: HEADING.fresh,
    subtitle: COUNTRY_COPY.freshSubtitle,
    title: titles.freshPhone,
  } as const;
  const facts = await settled(getLandingFacts('country', slug));
  if (isUnavailable(facts)) {
    return {
      count: facts,
      sections: [
        failedSection('row', {
          id: HEADING.madeFor,
          title: COUNTRY_COPY.madeFor,
        }),
        failedSection('row', fresh),
      ],
    };
  }
  if (facts?.type !== 'country') {
    return { count: null, sections: [] };
  }
  const second = secondRow(facts.madeFor);
  const loaders = countryRowLoaders(names.code, second);
  return {
    count: facts.count,
    sections: await Promise.all([
      second.kind === 'made-for'
        ? switchSection(
            loaders,
            ROW.second,
            { id: HEADING.madeFor, title: COUNTRY_COPY.madeFor },
            COUNTRY_COPY.madeForSwitch,
            second.tabs,
          )
        : rowSection(loaders, ROW.second, {
            id: HEADING.best,
            title: titles.best,
          }),
      rowSection(loaders, ROW.fresh, fresh),
    ]),
  };
}

/**
 * `/country/{slug}` (`CountryHero`, `CountrySections`): the name, Where to
 * start, Made for and New from, in the phone's words. The dot map is the
 * web's own drawing and is left out, and so is the name in the country's
 * own language: the contract has no place for it.
 */
export async function countryLanding(slug: string): Promise<LandingParts> {
  if (!isCountrySlug(slug)) {
    throw new AppNotFound();
  }
  const names = countryNames(slug);
  const titles = countryTitles(names);
  const [ground, start, rows] = await Promise.all([
    countryGround(slug),
    countryStart(names.code),
    countryRows(names, slug),
  ]);
  return {
    degraded: isUnavailable(rows.count),
    end: titles.endPhone,
    ground,
    hero: landingHero('country', {
      meta: metaItems(
        ['globe', names.code],
        ['season', countText(rows.count)],
        ['language', mostlyIn(names.languageName)],
      ),
      title: names.name,
    }),
    sections: [start, ...rows.sections],
  };
}
