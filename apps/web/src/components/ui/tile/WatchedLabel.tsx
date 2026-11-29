import { GLASS_LIGHT } from '@/components/ui/glass/glass';
import { eyeGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';

/**
 * On a small poster (under 120px, PosterArt's `poster` container: Where to
 * start, card thumbnails) the word would run past the art: the eye alone, in
 * a round badge, the word kept for screen readers
 */
const SMALL_POSTER_ROUND =
  '@max-[7.5rem]/poster:size-5.5 @max-[7.5rem]/poster:justify-center @max-[7.5rem]/poster:p-0 md:@max-[7.5rem]/poster:size-6.5';
const SMALL_POSTER_WORD = '@max-[7.5rem]/poster:sr-only';

const LABEL = `inline-flex h-5.5 items-center gap-1.5 rounded-full pr-2 pl-1.5 md:h-6.5 md:pr-2.25 md:pl-1.75 bg-[rgb(23_23_23/0.55)] text-caption font-medium text-white ${GLASS_LIGHT} ${SMALL_POSTER_ROUND}`;

/**
 * The glass "Watched" label on a poster (the eye alone on a small one). Put it in PosterTile's `overlay`
 * slot (from a client island when the cached row can't know the viewer); its
 * text joins the link's name: "Severance Watched".
 */
export default function WatchedLabel() {
  return (
    <span className={LABEL}>
      <Icon glyph={eyeGlyph} size={13} />
      <span className={SMALL_POSTER_WORD}>Watched</span>
    </span>
  );
}
