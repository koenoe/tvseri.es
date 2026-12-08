/**
 * Static titles, descriptions, nouns and end lines for the Discover index pages.
 */

export type IndexKind = 'country' | 'decade' | 'language' | 'network';

type IndexCopy = Readonly<{
  description: string;
  /** the end card's title */
  end: string;
  /** the meta line's noun: "60 countries" */
  noun: string;
  title: string;
}>;

export const INDEX_COPY: Readonly<Record<IndexKind, IndexCopy>> = {
  country: {
    description:
      'Every country with its own page on tvseri.es: series by where they were made.',
    end: 'That’s every country',
    noun: 'countries',
    title: 'Countries',
  },
  decade: {
    description:
      'Every decade with its own page on tvseri.es, from the 1940s to now: series by when they first aired.',
    end: 'That’s every decade',
    noun: 'decades',
    title: 'Decades',
  },
  language: {
    description:
      'Every language with its own page on tvseri.es: series by the language they were made in.',
    end: 'That’s every language',
    noun: 'languages',
    title: 'Languages',
  },
  network: {
    description:
      'Every network with its own page on tvseri.es, from AMC to ZDF.',
    end: 'That’s every network',
    noun: 'networks',
    title: 'Networks',
  },
};
