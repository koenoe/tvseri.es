import 'server-only';

import { isUnavailable } from '@/lib/cache/unavailable';
import { getLandingCount } from '@/lib/discover/data/landingCount';
import {
  LANGUAGE_COPY,
  languageTitles,
} from '@/lib/discover/language/languageCopy';
import { languageRows } from '@/lib/discover/language/loaders';
import { languageLook } from '@/lib/discover/language/look';
import { languageName } from '@/lib/discover/languageName';

import { AppNotFound } from '../../appRoute';
import { countText, landingHero, metaItems, rowSection } from '../landingParts';
import { settled } from '../parts';
import type { LandingParts } from './types';

/**
 * `/language/{slug}` (`LanguageHero`, `LanguageSections`): the name in its
 * own script, the count and Start here. The title wall and the script
 * switch are the web's own drawing and are left out, with the hero's
 * "Titles as they were written" that describes them.
 */
export async function languageLanding(slug: string): Promise<LandingParts> {
  const language = languageName(slug);
  if (!language) {
    throw new AppNotFound();
  }
  const [count, look, start] = await Promise.all([
    settled(getLandingCount('language', slug)),
    languageLook(slug),
    rowSection(languageRows(slug), 0, {
      icon: 'user',
      id: 'start',
      subtitle: LANGUAGE_COPY.startSubtitle,
      title: LANGUAGE_COPY.start,
    }),
  ]);
  return {
    degraded: isUnavailable(count),
    end: languageTitles(language).end,
    ground: look.ground,
    hero: landingHero('language', {
      meta: metaItems(
        ['language', language.english],
        ['season', countText(count)],
      ),
      title: language.native,
    }),
    sections: [start],
  };
}
