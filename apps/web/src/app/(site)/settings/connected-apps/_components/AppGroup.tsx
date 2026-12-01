import { type ReactNode, useId } from 'react';
import Dot from '@/components/ui/lane/Dot';
import { APP_CARDS_CLASS } from './layout';

/**
 * One kind of connection (Streaming services, Media server): a heading in
 * Settings' own look (a dot and the title, as Your data's and Streaming
 * services' cards head theirs), how these connect on its right (the
 * extension's line, what Plex needs), then its cards, 16px under it. On a phone
 * the note takes its own line under the title.
 */
export default function AppGroup({
  children,
  hint = null,
  note,
  title,
}: Readonly<{
  children: ReactNode;
  /** Under the heading: how the cards are ordered */
  hint?: ReactNode;
  note: ReactNode;
  title: string;
}>) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <div className="flex min-h-6 items-center justify-between gap-x-4 gap-y-1 max-md:flex-col max-md:items-start">
        <span className="flex items-center gap-3">
          <Dot colour="bg-white/35" />
          <h3 className="text-body" id={id}>
            {title}
          </h3>
        </span>
        <div className="min-w-0 text-meta text-white/60 max-md:w-full">
          {note}
        </div>
      </div>
      {hint}
      <div className={APP_CARDS_CLASS}>{children}</div>
    </section>
  );
}
