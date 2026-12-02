'use client';

import { createContext, type ReactNode, use } from 'react';

import type { AiringBinge } from '@/lib/series/binge';

import type { ShowSummary } from './show';

const ShowContext = createContext<ShowSummary | null>(null);

/** Gives the page's client islands the show summary (see `show.ts`). */
export default function ShowProvider({
  children,
  show,
}: Readonly<{ children: ReactNode; show: ShowSummary }>) {
  return <ShowContext.Provider value={show}>{children}</ShowContext.Provider>;
}

export function useShow(): ShowSummary {
  const show = use(ShowContext);
  if (!show) {
    throw new Error('useShow needs <ShowProvider> (the show page)');
  }
  return show;
}

/**
 * The page's binge day (`ShowSummary.binge`): the airing season to wait
 * out. None outside the page (a part drawn on its own), never a throw.
 */
export function useShowBinge(): AiringBinge | null {
  return use(ShowContext)?.binge ?? null;
}
