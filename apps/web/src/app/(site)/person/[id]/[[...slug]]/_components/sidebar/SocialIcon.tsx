import {
  instagramGlyph,
  tiktokGlyph,
  xGlyph,
  youtubeGlyph,
} from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import type { Glyph } from '@/components/ui/icon/types';
import type { SocialKind } from '@/lib/person/links';

/**
 * Brand marks for the Socials row, drawn as line icons (14px): the icon
 * set's socials, which the iOS app draws from the same files.
 */
const GLYPHS: Readonly<Record<SocialKind, Glyph>> = {
  instagram: instagramGlyph,
  tiktok: tiktokGlyph,
  x: xGlyph,
  youtube: youtubeGlyph,
};

export default function SocialIcon({ type }: Readonly<{ type: SocialKind }>) {
  return <Icon glyph={GLYPHS[type]} size={14} />;
}
