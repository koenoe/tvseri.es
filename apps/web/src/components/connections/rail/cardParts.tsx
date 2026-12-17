import Link from 'next/link';
import type { ReactNode } from 'react';

import { HIT_Y } from '@/components/ui/button/hitArea';
import { extensionGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import { EXTENSION_WORDS } from '@/lib/extension/extensionWords';

/**
 * The extension's one card on Connected apps (`passes-spec` §1.6): `w5`,
 * 20 corners, 16 in; installed it is a single line, 12 / 16 in
 */
export const RAIL_CARD = 'rounded-20 bg-white/5 p-4';
export const RAIL_CARD_SLIM = 'rounded-20 bg-white/5 px-4 py-3';
/** Pairing lifts it a step: `w8` with a `w10` ring */
export const RAIL_CARD_PAIRING =
  'rounded-20 bg-white/8 p-4 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.1)]';
/** Why it waits, 10 under the head */
export const CARD_WHY = 'mt-2.5 text-meta text-pretty text-white/80';
/** The card's actions, 14 under what's above */
export const CARD_ACTIONS = 'mt-3.5 flex flex-wrap items-center gap-2';

/** The extension's mark in the head's 20px slot */
export const EXTENSION_MARK = (
  <Icon className="shrink-0 text-white/80" glyph={extensionGlyph} size={20} />
);

/**
 * The name is the way to the extension's page, as production's status line
 * was: plain in the card's look, underlined on hover
 */
export const EXTENSION_NAME = (
  <Link
    className={`relative decoration-white/30 underline-offset-3 hover:underline ${HIT_Y[12]}`}
    href="/extension"
  >
    {EXTENSION_WORDS.name}
  </Link>
);

/** The mark, the name over its line, and what closes the row */
export function CardHead({
  lead,
  name,
  sub,
  trail,
}: Readonly<{
  lead: ReactNode;
  name: ReactNode;
  sub: ReactNode;
  trail?: ReactNode;
}>) {
  return (
    <div className="flex items-center gap-3">
      {lead}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-body-sm font-medium">{name}</span>
        <span className="text-meta text-white/80">{sub}</span>
      </span>
      {trail}
    </div>
  );
}
