import 'server-only';

import { isUnavailable, type Unavailable } from '@/lib/cache/unavailable';
import { getLandingCount } from '@/lib/discover/data/landingCount';
import {
  cardTitles,
  htmlLang,
  scriptTabs,
  type TitleCard,
} from '@/lib/discover/language/language';
import {
  LANGUAGE_COPY,
  languageTitles,
} from '@/lib/discover/language/languageCopy';
import { getTitleWall, languageRows } from '@/lib/discover/language/loaders';
import { languageLook } from '@/lib/discover/language/look';
import { type LanguageName, languageName } from '@/lib/discover/languageName';

import { AppNotFound } from '../../appRoute';
import {
  countText,
  failedSection,
  type Heading,
  landingHero,
  landingMeta,
  landingSection,
  perWidth,
  rowSection,
  wideOnly,
} from '../landingParts';
import { settled } from '../parts';
import type { AppTitleCard } from '../types';
import type { LandingParts } from './types';

/** The script switch under the hero (`ScriptSwitch`); null with one script */
function scripts(language: LanguageName) {
  const tabs = scriptTabs(language);
  return tabs.length > 0
    ? {
        label: LANGUAGE_COPY.scripts,
        tabs: tabs.map(({ key, label, lang }) => ({
          key,
          label,
          lang: lang ?? '',
        })),
      }
    : null;
}

/** A wall card (`TitleCard`): its lines in every script, each with its language */
const titleCard = (card: TitleCard, code: string): AppTitleCard => ({
  colour: card.color,
  id: card.id,
  meta: landingMeta(
    ['calendar', card.year],
    ['variantFilmStrip', wideOnly(card.kind)],
  ),
  titles: {
    english: cardTitles(card, 'english', code),
    native: cardTitles(card, 'native', code),
    romanized: cardTitles(card, 'romanized', code),
  },
});

/** The title wall (`Wall`): failed while it can't be read, left out when empty */
function wallSection(
  cards: ReadonlyArray<TitleCard> | Unavailable,
  heading: Heading,
  code: string,
) {
  if (isUnavailable(cards)) {
    return failedSection('wall', heading);
  }
  return cards.length > 0
    ? landingSection('wall', heading, {
        cards: cards.map((card) => titleCard(card, code)),
      })
    : null;
}

/**
 * `/language/{slug}` (`LanguageHero`, `LanguageSections`): the name in its
 * own script, the count, the script switch, Start here and the title wall
 */
export async function languageLanding(slug: string): Promise<LandingParts> {
  const language = languageName(slug);
  if (!language) {
    throw new AppNotFound();
  }
  const titles = languageTitles(language);
  const [count, look, start, wall] = await Promise.all([
    settled(getLandingCount('language', slug)),
    languageLook(slug),
    rowSection(languageRows(slug), 0, {
      icon: 'user',
      id: 'start',
      subtitle: LANGUAGE_COPY.startSubtitle,
      title: LANGUAGE_COPY.start,
    }),
    settled(getTitleWall(slug)),
  ]);
  return {
    degraded: isUnavailable(count),
    end: perWidth(titles.end),
    ground: look.ground,
    hero: landingHero('language', {
      meta: landingMeta(
        ['language', language.english],
        ['season', countText(count)],
        ['variantT', wideOnly(LANGUAGE_COPY.written)],
      ),
      scripts: scripts(language),
      title: language.native,
      titleLang: htmlLang(slug),
    }),
    sections: [
      start,
      wallSection(wall, { id: 'wall', title: titles.wall }, slug),
    ],
  };
}
