import type { AppWelcomeTop } from '@tvseri.es/schemas';

import Badge from '@/components/ui/button/Badge';
import { trendingGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';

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
      className="inline-flex max-w-full min-w-0 items-center gap-1.5"
      title={text}
      variant="label"
    >
      <Icon className="shrink-0" glyph={trendingGlyph} size={12} />
      <span className="truncate">{text}</span>
    </Badge>
  );
}
