import type { PersonLinkType } from '@tvseri.es/schemas';

import {
  instagramGlyph,
  tiktokGlyph,
  xGlyph,
  youtubeGlyph,
} from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import type { Glyph } from '@/components/ui/icon/types';

/**
 * Brand marks for the Socials row, drawn as line icons (14px): the icon
 * set's socials, which the iOS app draws from the same files.
 */
const GLYPHS: Readonly<Partial<Record<PersonLinkType, Glyph>>> = {
  instagram: instagramGlyph,
  tiktok: tiktokGlyph,
  x: xGlyph,
  youtube: youtubeGlyph,
};

export const SOCIAL_LABELS: Readonly<Partial<Record<PersonLinkType, string>>> =
  {
    instagram: 'Instagram',
    tiktok: 'TikTok',
    x: 'X',
    youtube: 'YouTube',
  };

export const hasSocialIcon = (type: PersonLinkType) => type in GLYPHS;

export default function SocialIcon({
  type,
}: Readonly<{ type: PersonLinkType }>) {
  const glyph = GLYPHS[type];
  return glyph ? <Icon glyph={glyph} size={14} /> : null;
}
