import ButtonLink from '@/components/ui/button/ButtonLink';
import { ButtonFace } from '@/components/ui/ghost/ghosts';
import { arrowRightGlyph } from '@/components/ui/icon/glyphs';
import cn from '@/lib/cn';

const ROW_LINK = 'px-4';
const ROW_LINK_SIZE = 'sm';

/**
 * A row's way to its whole page, beside its arrows: the small pill with a
 * leading arrow ("All 2,955 series", "Calendar"). Goes in the header's
 * `actions`.
 */
export default function RowLink({
  className,
  href,
  label,
}: Readonly<{
  /** a place's own override, with its reason where it's used */
  className?: string;
  href: string;
  label: string;
}>) {
  const classes = cn(ROW_LINK, className);
  return (
    <ButtonLink
      className={classes}
      href={href}
      icon={arrowRightGlyph}
      size={ROW_LINK_SIZE}
    >
      {label}
    </ButtonLink>
  );
}

/**
 * The link while its row loads (its href comes with the data): the same
 * pill, flat, in the box the link takes, so the header keeps its height
 */
export function RowLinkGhost({ label }: Readonly<{ label: string }>) {
  return (
    <ButtonFace
      className={ROW_LINK}
      icon={arrowRightGlyph}
      size={ROW_LINK_SIZE}
    >
      {label}
    </ButtonFace>
  );
}
