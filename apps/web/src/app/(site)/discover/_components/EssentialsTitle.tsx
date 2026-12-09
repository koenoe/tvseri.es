import Link from 'next/link';

import NetworkWordmark from '@/components/ui/network/NetworkWordmark';
import { GHOST_LOOK } from '@/components/ui/row/RowGhosts';
import { DISCOVER_SECTIONS } from '@/lib/discover/hubCopy';

const TITLE = DISCOVER_SECTIONS.essentials.title;

/** The logo is 20px tall (17 on a phone): its file at 2× */
const LOGO_HEIGHT_2X = 40;

type Props = Readonly<{
  href: string;
  /** TMDB's logo; without one the network's name is the title */
  logo: string | null;
  name: string;
  /** the logo's width / height, read from the file */
  ratio: number;
  silhouette: boolean;
}>;

/**
 * The logo is centred on the line, which in Inter is the capitals' middle: on
 * the baseline its 20px stood 3px above words 13px tall. The logo's box takes
 * the file's own ratio before it loads, so "Essentials" never moves.
 */
export default function EssentialsTitle({
  href,
  logo,
  name,
  ratio,
  silhouette,
}: Props) {
  const logoWidth = Math.round(LOGO_HEIGHT_2X * ratio);
  const logoSizes = `${Math.round((LOGO_HEIGHT_2X / 2) * ratio)}px`;
  const logoLabel = `${name}, all series`;
  return (
    <span className="inline-flex items-center gap-2.5 md:gap-3">
      <Link
        aria-label={logoLabel}
        className="group/logo inline-flex items-end rounded-6 leading-0 focus-visible:outline-offset-4"
        href={href}
      >
        {logo ? (
          <NetworkWordmark
            alt={name}
            className="h-4.25 w-auto opacity-95 group-hover/logo:opacity-100 [--chip-pad:2px] md:h-5"
            // the 20px-tall box at 2×, at the logo's own ratio (CSS sets the
            // height; the attributes give the width before it loads)
            height={LOGO_HEIGHT_2X}
            silhouette={silhouette}
            sizes={logoSizes}
            src={logo}
            width={logoWidth}
          />
        ) : (
          name
        )}
      </Link>
      {TITLE}
    </span>
  );
}

const LOGO_GHOST = `inline-block h-4.25 w-17 rounded-4 md:h-5 md:w-20 ${GHOST_LOOK.loading}`;

/**
 * The title while Essentials loads: the logo's place (its 20px line, 17 on
 * a phone, at a typical width) centred as the logo is, then "Essentials"
 */
export function EssentialsTitleGhost() {
  return (
    <span className="inline-flex items-center gap-2.5 md:gap-3">
      <span aria-hidden className={LOGO_GHOST} />
      {TITLE}
    </span>
  );
}
