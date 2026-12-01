import Link from 'next/link';

import { importGlyph, linkGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import type { Glyph } from '@/components/ui/icon/types';

import { HISTORY_PILL, PILL_ROW } from './layout';

function Pill({
  glyph,
  href,
  label,
}: Readonly<{ glyph: Glyph; href: string; label: string }>) {
  return (
    <Link className={HISTORY_PILL} href={href}>
      <Icon glyph={glyph} size={15} />
      {label}
    </Link>
  );
}

/** Your history elsewhere: a connected app (Netflix, Prime Video, Disney+, HBO Max, Paramount+, Apple TV+, iPlayer, Plex), or a file */
export default function HistoryLinks() {
  return (
    <div className={PILL_ROW}>
      <Pill
        glyph={linkGlyph}
        href="/settings/connected-apps"
        label="Connect an app"
      />
      <Pill glyph={importGlyph} href="/settings/import" label="Import a file" />
    </div>
  );
}
