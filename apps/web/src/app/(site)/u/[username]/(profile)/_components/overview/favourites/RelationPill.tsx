import { GLASS } from '@/components/ui/glass/glass';
import {
  bookmarkGlyph,
  completeGlyph,
  eyeGlyph,
  heartGlyph,
  sparkleGlyph,
  stopGlyph,
} from '@/components/ui/icon/glyphs';
import type { Glyph, ToggleGlyph } from '@/components/ui/icon/types';
import SharedRelationPill, {
  type RelationPillLayout,
} from '@/components/ui/relation/RelationPill';
import { RELATION_LABEL, type Relation } from '@/lib/profile/relation';

const ICON: Readonly<Record<Relation, Glyph | ToggleGlyph>> = {
  'both-love': heartGlyph,
  'both-stopped': stopGlyph,
  new: sparkleGlyph,
  seen: completeGlyph,
  watching: eyeGlyph,
  watchlist: bookmarkGlyph,
};

/** The quiet tone every relation but the two greens wears */
const PLAIN_TONE =
  'bg-white/5 text-white/80 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.06)]';

const TONE: Readonly<Record<Relation, string>> = {
  'both-love':
    'bg-[rgb(143_220_90/0.2)] text-[#c9f2ad] shadow-[inset_0_0_0_1px_rgb(143_220_90/0.4),0_0_14px_rgb(143_220_90/0.18)]',
  'both-stopped': PLAIN_TONE,
  new: 'bg-[rgb(143_220_90/0.14)] text-[#b9ec95] shadow-[inset_0_0_0_1px_rgb(143_220_90/0.22)]',
  seen: PLAIN_TONE,
  watching: PLAIN_TONE,
  watchlist: PLAIN_TONE,
};

const PILL: RelationPillLayout = {
  icon: 13,
  pill: 'flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-caption font-medium backdrop-blur-[12px]',
};

/** The visitor's one pill per favourite: the strongest relation only. */
export default function RelationPill({
  relation,
}: Readonly<{ relation: Relation }>) {
  const label = RELATION_LABEL[relation];
  const glass = relation === 'new' || relation === 'both-love' ? '' : GLASS;
  const tone = `${TONE[relation]} ${glass}`;
  const icon = ICON[relation];
  return (
    <SharedRelationPill glyph={icon} label={label} layout={PILL} tone={tone} />
  );
}
