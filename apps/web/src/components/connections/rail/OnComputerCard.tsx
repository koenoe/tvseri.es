import type { ReactNode } from 'react';

import AppTile from '@/components/brand/AppTile';
import CopyButton from '@/components/ui/button/CopyButton';
import { WELCOME_COPY } from '@/lib/welcome/copy';

/** Four of the services it brings in, overlapping */
const LOGOS = ['netflix', 'prime', 'bbc', 'hbomax'] as const;

/**
 * Each tile's ring is the card's own colour where they overlap: the top of
 * its `w8`-to-`w5` ground over the page (raw: no token)
 */
const LOGO = 'rounded-8 shadow-[0_0_0_2px_#232a2b] not-first:-ml-1.5';

/**
 * Off desktop Chromium the services connect on a computer: the services,
 * why, and the link to copy across (this page's address). `children` close
 * the action row (the welcome's "It waits for you…").
 */
export default function OnComputerCard({
  body,
  children,
}: Readonly<{ body: string; children?: ReactNode }>) {
  const words = WELCOME_COPY.history.computer;
  return (
    <div className="rounded-20 bg-linear-to-b from-white/8 to-white/5 p-5">
      <div aria-hidden="true" className="flex">
        {LOGOS.map((app) => (
          <span className={LOGO} key={app}>
            <AppTile app={app} size="logos" />
          </span>
        ))}
      </div>
      <h2 className="mt-3.5 text-title-3 text-balance">{words.title}</h2>
      <p className="mt-1.5 text-body-sm text-pretty text-white/80">{body}</p>
      <div className="mt-4 flex flex-wrap items-center gap-3.5">
        <CopyButton copied={words.copied} variant="primary">
          {words.copy}
        </CopyButton>
        {children}
      </div>
    </div>
  );
}
