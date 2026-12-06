import 'server-only';

import type { EpisodePerson, EpisodeWithCredits } from '@tvseri.es/schemas';
import { toSlug } from '@tvseri.es/utils';

import type { SlugPerson } from './episodeCredits';

/**
 * A guest star or crew member with the person page's slug, made by the
 * API's own rule (`normalizePersons`): a link goes straight to the
 * canonical URL. A server module, so the slug code stays out of the
 * browser.
 */
const withSlug = (person: EpisodePerson): SlugPerson => ({
  ...person,
  slug: toSlug(person.name),
});

/** The episode's own credits, each person with their slug */
export const episodeCreditsOf = (
  details: Pick<EpisodeWithCredits, 'credits'>,
) => ({
  credits: {
    crew: details.credits.crew.map(withSlug),
    guestStars: details.credits.guestStars.map(withSlug),
  },
});
