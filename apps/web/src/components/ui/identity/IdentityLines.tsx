import Link from 'next/link';
import type { ReactNode } from 'react';

import { HIT_Y } from '@/components/ui/button/hitArea';
import Icon from '@/components/ui/icon/Icon';
import type { Glyph, ToggleGlyph } from '@/components/ui/icon/types';

/**
 * The sidebar identity's shared measures: the profile's own block, the
 * Stats sidebar's and the Settings preview's
 */

/** The handle, the meta lines, the services and the action */
export const IDENTITY_BLOCK = 'flex flex-col gap-[22px]';

const IDENTITY_LINES =
  'flex flex-col gap-3 text-[14px] leading-[normal] text-white/70';

// A pill that doesn't fit beside the count ("Follows you" in a narrow
// sidebar) drops to its own row instead of running past the edge
const IDENTITY_LINE =
  'flex flex-wrap items-center gap-x-2.5 gap-y-2 whitespace-nowrap';

const IDENTITY_ICON = 'size-[15px]';

export function IdentityLines({ children }: Readonly<{ children: ReactNode }>) {
  return <div className={IDENTITY_LINES}>{children}</div>;
}

type LineProps = Readonly<{
  children: ReactNode;
  glyph: Glyph | ToggleGlyph;
}>;

export function IdentityLine({ children, glyph }: LineProps) {
  return (
    <span className={IDENTITY_LINE}>
      <Icon className={IDENTITY_ICON} glyph={glyph} size={13} />
      {children}
    </span>
  );
}

/** About 17px tall, 41 to the pointer: the lines above and below don't link, the services sit 22px under */
const LINK_LINE = `${IDENTITY_LINE} ${HIT_Y[12]} relative hover:text-white`;

export function IdentityLinkLine({
  children,
  glyph,
  href,
}: LineProps & Readonly<{ href: string }>) {
  return (
    <Link className={LINK_LINE} href={href}>
      <Icon className={IDENTITY_ICON} glyph={glyph} size={13} />
      {children}
    </Link>
  );
}
