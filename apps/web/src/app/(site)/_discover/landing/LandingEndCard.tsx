import ButtonLink from '@/components/ui/button/ButtonLink';
import { CARD_PAD, CARD_SURFACE } from '@/components/ui/card/cardStyles';
import { arrowLeftGlyph } from '@/components/ui/icon/glyphs';
import { PAGE_COLUMN } from '@/components/ui/page/pageColumn';
import { TitleGhost } from '@/components/ui/row/RowGhosts';

import cn from '@/lib/cn';

import PerBreakpoint from './PerBreakpoint';

type Props = Readonly<{
  /** one plain line: "Try another genre next." */
  line: string;
  /** the title on a phone, where it reads differently */
  phoneTitle?: string;
  /** "That’s the best of crime", "That’s dystopia" */
  title: string;
  /** the title comes with the data (a page's shell before its slug is known): a bar in the title's line, the rest is static */
  titleGhost?: boolean;
}>;

/** A row on desktop, stacked on a phone */
const CARD = cn(
  'flex flex-col items-start gap-4 md:flex-row md:items-center md:justify-between md:gap-8',
  CARD_SURFACE,
  CARD_PAD,
);

/**
 * The end of a bounded landing: a title, one line and only "Back to
 * Discover" (no search button)
 */
export default function LandingEndCard({
  line,
  phoneTitle,
  title,
  titleGhost = false,
}: Props) {
  const hidden = titleGhost || undefined;
  return (
    <section
      aria-hidden={hidden}
      aria-label={titleGhost ? undefined : title}
      className={PAGE_COLUMN}
    >
      <div className={CARD}>
        <div className="flex flex-col">
          <p className="text-title-3 text-white">
            {titleGhost ? (
              <TitleGhost className="h-4 w-56 md:h-4" />
            ) : (
              <PerBreakpoint desktop={title} phone={phoneTitle} />
            )}
          </p>
          <p className="mt-2 text-body-sm text-white/80">{line}</p>
        </div>
        <ButtonLink href="/discover" icon={arrowLeftGlyph} variant="outline">
          Back to Discover
        </ButtonLink>
      </div>
    </section>
  );
}
