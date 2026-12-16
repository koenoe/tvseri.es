import type { AppWelcomeTop } from '@tvseri.es/schemas';
import Badge from '@/components/ui/button/Badge';
import { badgeStyles } from '@/components/ui/button/buttonStyles';
import { FLAT } from '@/components/ui/ghost/ghosts';
import { trendingGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import cn from '@/lib/cn';
import { WELCOME_COPY } from '@/lib/welcome/copy';

const PILL_CLASS = 'inline-flex max-w-full min-w-0 items-center gap-1.5';
const GHOST_CLASS = badgeStyles({
  className: cn(PILL_CLASS, FLAT),
  variant: 'label',
});

/** A usual series' title: the ghost's width (its height is the label's line) */
const STAND_IN = `${WELCOME_COPY.top.region} · Stranger Things`;

/**
 * Home Spotlight's rank label (`Badge` variant `label`): outline capsule with
 * the 12px trending mark, naming today's top series (region or picked services).
 */
export default function TopPill({
  top,
}: Readonly<{ top: AppWelcomeTop | null }>) {
  if (!top) {
    return null;
  }
  const text = `${top.label} · ${top.title}`;
  return (
    <Badge
      className={PILL_CLASS}
      data-slot="welcome-pill"
      title={text}
      variant="label"
    >
      <Icon className="shrink-0" glyph={trendingGlyph} size={12} />
      <span className="truncate">{text}</span>
    </Badge>
  );
}

/** The label before today's top is known: its box, flat */
export function TopPillGhost() {
  return (
    <span
      aria-hidden="true"
      className={GHOST_CLASS}
      data-placeholder="welcome-pill"
    >
      <Icon className="shrink-0" glyph={trendingGlyph} size={12} />
      <span className="truncate">{STAND_IN}</span>
    </span>
  );
}
