import type { PersonLink, PersonLinkType } from '@tvseri.es/schemas';

import externalHref from '@/lib/routing/externalHref';

/** The socials the page draws a mark for; Wikidata is a source, not a social */
export const SOCIAL_LABELS = {
  instagram: 'Instagram',
  tiktok: 'TikTok',
  x: 'X',
  youtube: 'YouTube',
} as const satisfies Partial<Record<PersonLinkType, string>>;

export type SocialKind = keyof typeof SOCIAL_LABELS;

const isSocial = (type: PersonLinkType): type is SocialKind =>
  Object.hasOwn(SOCIAL_LABELS, type);

export const imdbUrl = (imdbId: string) =>
  `https://www.imdb.com/name/${imdbId}/`;

export type PersonLinksView = Readonly<{
  imdb: string | null;
  socials: ReadonlyArray<
    Readonly<{ kind: SocialKind; label: string; url: string }>
  >;
}>;

/**
 * The IMDb pill and the social circles: only http(s) links from the
 * upstream data; IMDb from the person's id when the links have none
 */
export function personLinks(
  links: ReadonlyArray<PersonLink>,
  imdbId: string | undefined,
  name: string,
): PersonLinksView {
  const safe = links.flatMap((link) => {
    const url = externalHref(link.url);
    return url ? [{ ...link, url }] : [];
  });
  const imdb = safe.find((link) => link.type === 'imdb')?.url;
  return {
    imdb: imdb ?? (imdbId ? imdbUrl(imdbId) : null),
    socials: safe.flatMap((link) =>
      isSocial(link.type)
        ? [
            {
              kind: link.type,
              label: `${name} on ${SOCIAL_LABELS[link.type]}`,
              url: link.url,
            },
          ]
        : [],
    ),
  };
}
