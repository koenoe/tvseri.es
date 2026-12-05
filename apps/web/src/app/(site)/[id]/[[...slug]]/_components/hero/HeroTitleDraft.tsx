'use client';

import type { ReactNode } from 'react';

import { createLoader } from '@/lib/lazy/createLoader';
import { useLoader } from '@/lib/lazy/useLoader';
import { useHeroTitleDraft } from '../admin/heroDraft';

/**
 * The title's code for a draft: admins only, so it stays out of the page's
 * first load (`AdminImagesIsland` preloads it at idle).
 */
export const draftTitleArt = createLoader(() =>
  import('./HeroTitleArt').then((module) => module.default),
);

/**
 * The served title (`children`, rendered on the server), or, while an admin
 * picks images, their live pick: the picked logo, or the written title.
 */
export default function HeroTitleDraft({
  children,
  logo,
  seriesId,
  title,
}: Readonly<{
  children: ReactNode;
  logo: string | undefined;
  seriesId: number;
  title: string;
}>) {
  const draft = useHeroTitleDraft(seriesId, logo);
  const [Art] = useLoader(draftTitleArt, draft !== undefined);
  if (!draft || !Art) {
    return children;
  }
  const src = draft.kind === 'logo' ? draft.url : undefined;
  return <Art src={src} title={title} />;
}
