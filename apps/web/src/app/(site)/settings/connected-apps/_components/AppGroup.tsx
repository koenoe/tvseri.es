import { type ReactNode, useId } from 'react';
import Dot from '@/components/ui/lane/Dot';

/**
 * One kind of connection (Streaming services, Media server): a heading in
 * Settings' own look (a dot and the title, as Your data's and Streaming
 * services' cards head theirs), how these connect on its right (the
 * extension's line, Plex Pass), then its cards, 16px under it. On a phone
 * the note takes its own line under the title.
 */
export default function AppGroup({
  children,
  note,
  title,
}: Readonly<{ children: ReactNode; note: ReactNode; title: string }>) {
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
      {/* The cards, a little closer than the page once spaced them (16, was 24) */}
      <div className="flex flex-col gap-4">{children}</div>
    </section>
  );
}
