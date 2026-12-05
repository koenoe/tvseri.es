import TitleArt from '@/components/ui/title/TitleArt';

/**
 * The show's title treatment as the page's h1: the Hero variant at page
 * size (`TitleArt`: bottom left, 300×80 on phones, 500×160 from md, the
 * same shape so logos scale alike), else the title in the display style.
 * Rendered on the server; the client loads it only for an admin's draft
 * (`HeroTitleDraft`).
 */
export default function HeroTitleArt({
  src,
  title,
}: Readonly<{ src: string | undefined; title: string }>) {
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
