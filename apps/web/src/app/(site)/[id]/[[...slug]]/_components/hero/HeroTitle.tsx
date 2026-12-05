import HeroTitleArt from './HeroTitleArt';
import HeroTitleDraft from './HeroTitleDraft';

/**
 * The show's title treatment as the page's h1, rendered on the server. While
 * an admin picks images, their live pick takes its place (`HeroTitleDraft`).
 */
export default function HeroTitle({
  logo,
  seriesId,
  title,
}: Readonly<{ logo?: string; seriesId: number; title: string }>) {
  return (
    <HeroTitleDraft logo={logo} seriesId={seriesId} title={title}>
      <HeroTitleArt src={logo} title={title} />
    </HeroTitleDraft>
  );
}
