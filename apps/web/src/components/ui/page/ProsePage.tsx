import type { ReactNode } from 'react';

import Page from '@/components/background/Page';

/**
 * A page of plain text (Privacy, Support): its title and lede over a column
 * of `ProseSection`s, no data and no viewer, so the whole page is the static
 * shell.
 */
export default function ProsePage({
  children,
  lede,
  testId,
  title,
}: Readonly<{
  children: ReactNode;
  lede: string;
  testId: string;
  title: string;
}>) {
  return (
    <Page>
      <div
        className="mx-auto flex w-full max-w-page flex-col gap-6 px-gutter"
        data-testid={testId}
      >
        <header className="flex max-w-[808px] flex-col gap-3 pt-6 pb-2 md:pt-7 md:pb-6">
          <h1 className="font-display text-display">{title}</h1>
          <p className="max-w-160 text-body text-white/60">{lede}</p>
        </header>
        <div className="flex max-w-[808px] flex-col gap-8">{children}</div>
      </div>
    </Page>
  );
}
