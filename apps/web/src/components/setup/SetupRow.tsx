import type { AppSetup } from '@tvseri.es/schemas';

import ButtonLink from '@/components/ui/button/ButtonLink';
import EmptyState from '@/components/ui/empty/EmptyState';
import { seasonGlyph } from '@/components/ui/icon/glyphs';
import { welcomePath } from '@/lib/welcome/link';

import { SETUP_BARS, SETUP_LINE, SETUP_SLOT, setupBar } from './setupLayout';

/**
 * Finish setting up, while any part is open: a quiet status line (the calm
 * `EmptyState` line, the layers glyph), what's next and how far along, a bar
 * per part and Continue into the welcome at the first open step. On Home
 * above Continue watching, and on the owner's profile above Up next; `next`
 * is where the welcome lands after (the profile; Home is its default).
 * Presentational: each page reads `setup` and decides where it goes.
 */
export default function SetupRow({
  className,
  next,
  setup,
}: Readonly<{
  className?: string;
  next?: string;
  setup: AppSetup;
}>) {
  const href = welcomePath({ next, step: setup.next });
  const action = (
    <ButtonLink href={href} size="sm">
      {setup.action}
    </ButtonLink>
  );
  const line = <span className={SETUP_LINE}>{setup.line}</span>;
  return (
    <section
      aria-label={setup.title}
      className={className}
      data-slot={SETUP_SLOT}
    >
      <EmptyState
        action={action}
        glyph={seasonGlyph}
        sub={line}
        title={setup.title}
      >
        {/* the line says the count: the bars only draw it */}
        <span aria-hidden="true" className={SETUP_BARS}>
          {setup.bars.map((bar) => {
            const barClass = setupBar(bar.done);
            const barState = bar.done ? 'done' : 'open';
            return (
              <span className={barClass} data-bar={barState} key={bar.part} />
            );
          })}
        </span>
      </EmptyState>
    </section>
  );
}
