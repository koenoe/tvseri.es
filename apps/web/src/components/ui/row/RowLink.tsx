import ButtonLink from '@/components/ui/button/ButtonLink';
import { arrowRightGlyph } from '@/components/ui/icon/glyphs';
import cn from '@/lib/cn';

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
  const classes = cn('px-4', className);
  return (
    <ButtonLink
      className={classes}
      href={href}
      icon={arrowRightGlyph}
      size="sm"
    >
      {label}
    </ButtonLink>
  );
}
