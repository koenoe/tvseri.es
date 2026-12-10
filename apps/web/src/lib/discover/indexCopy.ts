/**
 * Static titles, descriptions, nouns and end lines for the Discover index
 * pages, for the web's pages and the app's answer.
 */

import type { AppIcon } from '@tvseri.es/schemas';
import { formatGrouped } from '@tvseri.es/utils';

export type IndexKind = 'country' | 'decade' | 'language' | 'network';

/** Every index's ground, a shade darker than the site's */
export const INDEX_GROUND = '#121718';

type IndexCopy = Readonly<{
  description: string;
  /** the end card's title */
  end: string;
  /** the meta line's icon, by the name the app's answers carry */
  icon: AppIcon;
  /** the meta line's noun: "60 countries" */
  noun: string;
  title: string;
}>;

export const INDEX_COPY: Readonly<Record<IndexKind, IndexCopy>> = {
  country: {
    description:
      'Every country with its own page on tvseri.es: series by where they were made.',
    end: 'That’s every country',
    icon: 'globe',
    noun: 'countries',
    title: 'Countries',
  },
  decade: {
    description:
      'Every decade with its own page on tvseri.es, from the 1940s to now: series by when they first aired.',
    end: 'That’s every decade',
    icon: 'calendar',
    noun: 'decades',
    title: 'Decades',
  },
  language: {
    description:
      'Every language with its own page on tvseri.es: series by the language they were made in.',
    end: 'That’s every language',
    icon: 'language',
    noun: 'languages',
    title: 'Languages',
  },
  network: {
    description:
      'Every network with its own page on tvseri.es, from AMC to ZDF.',
    end: 'That’s every network',
    icon: 'variantTv',
    noun: 'networks',
    title: 'Networks',
  },
};

/** The meta line: "24 countries" */
export const indexMeta = (kind: IndexKind, count: number) =>
  `${formatGrouped(count)} ${INDEX_COPY[kind].noun}`;
