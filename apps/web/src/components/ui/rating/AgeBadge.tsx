import { ratedLabel } from '@/lib/format/rating';

/**
 * A series' age rating ("15"), outlined, in the meta line's white/60 (never
 * dimmed again: `opacity-60` on it made it 36% white, under 4.5:1 on any
 * ground), as the series page and the welcome's focus card draw it. "Rated
 * 15" to assistive tech and on hover.
 */
export default function AgeBadge({ rating }: Readonly<{ rating: string }>) {
  return (
    <span
      className="flex h-7 min-w-7 items-center justify-center rounded-6 border border-white/36 px-1.5 text-caption text-white/60"
      title={ratedLabel(rating)}
    >
      <span className="sr-only">Rated </span>
      {rating}
    </span>
  );
}
