import type { ReactNode } from 'react';

import RowHeader from '@/components/ui/row/RowHeader';
import { HUB_HEAD } from '@/components/ui/row/rowLayout';

/**
 * The heading's edges are the page column's, not a row's insets, and its
 * line is the hub rows' header line, so it lines up with the rows around it
 */
const HEAD = `[--row-end:0px] [--row-start:0px] ${HUB_HEAD}`;

/**
 * One of the hub's browse sections: its plain name and the line under it
 * (static, so they are in the shell however the section's data does), then
 * the section's own shape. The body has no row insets: a failed section's
 * card places itself from the column's edges.
 */
export default function HubSection({
  actions,
  children,
  description,
  id,
  title,
}: Readonly<{
  /** beside the name, at the line's end ("All" on a phone's Network) */
  actions?: ReactNode;
  children: ReactNode;
  description?: ReactNode;
  id: string;
  title: string;
}>) {
  const titleId = `${id}-title`;
  return (
    <section
      aria-labelledby={titleId}
      className="mx-auto flex w-full max-w-page flex-col gap-4 px-gutter md:gap-6"
      id={id}
    >
      <div className={HEAD}>
        <RowHeader
          actions={actions}
          description={description}
          title={title}
          titleId={titleId}
        />
      </div>
      <div className="[--row-end:0px] [--row-start:0px]">{children}</div>
    </section>
  );
}
