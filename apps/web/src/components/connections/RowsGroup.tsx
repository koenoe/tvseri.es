import type { ComponentProps, ReactNode } from 'react';

import cn from '@/lib/cn';

/**
 * A group of Connected apps' rows (`passes-spec` §1.1, p2): its heading,
 * with a note beside it where one applies (Media server's Plex Pass), then
 * its rows. One look on Connected apps and the welcome's last step
 */
export default function RowsGroup({
  children,
  className,
  note = null,
  title,
  ...rest
}: Readonly<
  Omit<ComponentProps<'section'>, 'title'> & {
    /** Beside the heading */
    note?: ReactNode;
    title: string;
  }
>) {
  const classes = cn('flex flex-col gap-3', className);
  return (
    <section className={classes} {...rest}>
      <div className="flex min-w-0 items-center gap-2.5">
        <h2 className="text-title-3">{title}</h2>
        {note}
      </div>
      {children}
    </section>
  );
}
