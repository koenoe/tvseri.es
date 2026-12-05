import type { ReactNode } from 'react';

import Badge from '@/components/ui/button/Badge';
import cn from '@/lib/cn';

/** The heading's row, rule and title: a placeholder that mirrors it draws the same */
export const SECTION_HEAD_ROW = 'flex items-center gap-3.5';
/** Where the rule sits in the row: its slot, not the line (`SectionRule` draws that) */
export const SECTION_RULE = 'ml-1.5 flex-1';
export const SECTION_TITLE = 'whitespace-nowrap text-title-2';

export type SectionHeadLayout = Readonly<{
  row: string;
  /** the rule's slot: spacing and flex, not the line */
  rule: string;
  title: string;
}>;

/**
 * Its slot is a size container so a rule squeezed under 24px (a long title and
 * a link in a sidebar) drops out instead of leaving a stub; CSS only, no
 * measuring.
 */
export function SectionRule({ className }: Readonly<{ className: string }>) {
  const slot = cn('@container', className);
  return (
    <span aria-hidden="true" className={slot}>
      <span className="block h-0.5 rounded-2 bg-white/8 @max-[24px]:hidden" />
    </span>
  );
}

const MAIN: SectionHeadLayout = {
  row: SECTION_HEAD_ROW,
  rule: SECTION_RULE,
  title: SECTION_TITLE,
};

/** `size="side"` is the sidebars' title-3. */
export default function SectionHead({
  count,
  id,
  layout = MAIN,
  leading,
  link,
  size = 'main',
  title,
}: Readonly<{
  /** A number is drawn as the pill, a node as given */
  count?: ReactNode;
  id: string;
  /** a place's own spacing and title (each keeps its own look) */
  layout?: SectionHeadLayout;
  leading?: ReactNode;
  link?: ReactNode;
  size?: 'main' | 'side';
  title: ReactNode;
}>) {
  const titleClass =
    size === 'side' ? 'whitespace-nowrap text-title-3' : layout.title;
  return (
    <div className={layout.row}>
      {leading}
      <h2 className={titleClass} id={id}>
        {title}
      </h2>
      {typeof count === 'number' ? (
        <Badge variant="count">{count}</Badge>
      ) : (
        count
      )}
      <SectionRule className={layout.rule} />
      {link}
    </div>
  );
}
