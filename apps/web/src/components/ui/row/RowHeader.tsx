import type { ReactNode } from 'react';

import Icon from '@/components/ui/icon/Icon';
import type { Glyph } from '@/components/ui/icon/types';

export type RowHeading = Readonly<{
  /** controls before the arrows, pushed to the end with them (a `RowLink`: "All 2,955 series") */
  actions?: ReactNode;
  /** a number after the title, e.g. the watchlist's 42 */
  count?: number;
  /**
   * a line under the title at every width ("Our curated list, in order"):
   * what the section holds, where a subtitle beside it would not fit
   */
  description?: ReactNode;
  /** the 13px line icon before the description */
  descriptionGlyph?: Glyph;
  /**
   * one plain line after the title, e.g. "Loved by the few who found them";
   * desktop only: phones have no room for it
   */
  subtitle?: string;
  /** the 13px line icon before the subtitle */
  subtitleGlyph?: Glyph;
  title: string;
  /**
   * what the h2 shows instead of the plain title (a logo + "Essentials", a
   * link); `title` still names the arrows
   */
  titleContent?: ReactNode;
}>;

type Props = RowHeading &
  Readonly<{
    /** the arrows island, pushed to the end of the line */
    children?: ReactNode;
    /** desktop only, after the subtitle: e.g. the "You've seen 3 of 6" line */
    note?: ReactNode;
    /** desktop only, right after the title: a row switch */
    switcher?: ReactNode;
    titleId: string;
  }>;

/**
 * Title (title-2), then the optional count and subtitle, then the actions
 * (a `RowLink`) and the arrows. The words share the title's baseline (a
 * 14px subtitle centred on a 24px title sat 3px high); the controls sit
 * centred on the line. One line whose box is the title's line box: the 40px arrows
 * overflow it (−6px), so title-2 → cards is the rhythm's 24.
 */
export default function RowHeader({
  actions,
  children,
  count,
  description,
  descriptionGlyph,
  note,
  subtitle,
  subtitleGlyph,
  switcher,
  title,
  titleContent,
  titleId,
}: Props) {
  const heading = (
    <h2
      className="min-w-0 truncate text-title-2 text-white"
      id={titleId}
      title={titleContent ? undefined : title}
    >
      {titleContent ?? title}
    </h2>
  );
  return (
    <div className="flex min-h-[var(--row-head-h,auto)] items-baseline gap-2.5 pr-(--row-end) pl-(--row-start) md:gap-[var(--row-head-gap,20px)]">
      {description ? (
        <div className="flex min-w-0 flex-col gap-1">
          {heading}
          <p className="flex items-start gap-1.5 text-caption text-pretty text-white/60 md:items-center md:text-meta">
            {descriptionGlyph ? (
              <Icon
                className="mt-1 size-[var(--row-meta-icon,13px)] shrink-0 md:mt-0"
                glyph={descriptionGlyph}
                size={13}
              />
            ) : null}
            {description}
          </p>
        </div>
      ) : (
        heading
      )}
      {switcher ? (
        // 8 more after the title's gap
        <div className="ml-2 shrink-0 self-center max-md:hidden">
          {switcher}
        </div>
      ) : null}
      {count === undefined ? null : (
        <span className="shrink-0 text-body-sm font-medium text-white/60 tabular-nums">
          {count}
        </span>
      )}
      {subtitle ? (
        <span className="flex min-w-0 items-baseline gap-1.5 text-body-sm text-white/60 max-md:hidden">
          {subtitleGlyph ? (
            <Icon
              className="size-[var(--row-meta-icon,13px)] shrink-0 self-center"
              glyph={subtitleGlyph}
              size={13}
            />
          ) : null}
          <span className="truncate">{subtitle}</span>
        </span>
      ) : null}
      {note ? (
        // on the title's baseline, as the subtitle is: centred on the line it
        // sat higher than the subtitle beside it
        <span className="flex min-w-0 items-baseline gap-1.5 text-body-sm text-white/60 max-md:hidden">
          {note}
        </span>
      ) : null}
      {actions ? (
        <span className="ml-auto flex shrink-0 items-center gap-3.5 self-center">
          {actions}
          {children}
        </span>
      ) : (
        children
      )}
    </div>
  );
}
