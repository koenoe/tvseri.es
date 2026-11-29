'use client';

import PanelSheet from '@/components/ui/dialog/PanelSheet';
import { peopleCount } from '@/lib/series/castAndCrew';

import CastSheetList from './CastSheetList';

/**
 * The cast & crew sheet: everyone who made the show, the cast then the
 * crew in IMDb's sections, each face linking to the person. The panel
 * (`PanelSheet`) stays 80% of a phone's screen while its list loads in
 * (`CastSheetList`). Loaded with its first press (`CastSheetButton`).
 */
export default function CastSheet({
  onOpenChange,
  open,
  title,
  total,
}: Readonly<{
  onOpenChange: (open: boolean) => void;
  open: boolean;
  /** the show's title */
  title: string;
  total: number;
}>) {
  const count = `· ${peopleCount(total)}`;
  // Fits one line at 480px; a longer title wraps, balanced, and
  // "· 311 people" stays together
  const subtitle = (
    <>
      {title} <span className="whitespace-nowrap">{count}</span>
    </>
  );
  return (
    <PanelSheet
      onOpenChange={onOpenChange}
      open={open}
      phoneHeight="tall"
      subtitle={subtitle}
      title="All cast & crew"
    >
      {/* The list carries the space under the header (`PanelSheet`'s scroll has none) */}
      <div className="md:pt-2">
        <CastSheetList total={total} />
      </div>
    </PanelSheet>
  );
}
