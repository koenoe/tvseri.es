'use client';

import TitleArt from '@/components/ui/title/TitleArt';

import { useHeroTitleDraft } from '../admin/heroDraft';

/**
 * The show's title treatment as the page's h1: the Hero variant at page
 * size (`TitleArt`: bottom left, 300×80 on phones, 500×160 from md, the
 * same shape so logos scale alike), else the title in the display style.
 * While an admin picks images, their live pick.
 */
export default function HeroTitle({
  logo,
  seriesId,
  title,
}: Readonly<{ logo?: string; seriesId: number; title: string }>) {
  const draft = useHeroTitleDraft(seriesId, logo);
  const src = draft ? (draft.kind === 'logo' ? draft.url : undefined) : logo;
  return (
    <TitleArt
      as="h1"
      draggable={false}
      loading="eager"
      size="page"
      src={src}
      title={title}
      variant="hero"
    />
  );
}
