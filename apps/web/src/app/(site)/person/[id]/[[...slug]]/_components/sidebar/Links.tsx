import { HIT_Y } from '@/components/ui/button/hitArea';
import { externalGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import { isUnavailable } from '@/lib/cache/unavailable';
import cn from '@/lib/cn';
import { imdbUrl, personLinks, SOCIAL_LABELS } from '@/lib/person/links';
import { loadLinks } from '@/lib/person/loaders';
import SocialIcon from './SocialIcon';

const ROW = 'flex items-center gap-2';
/**
 * 44px tall to the thumb and 4px into each side of the 8px gap (the
 * `::after` starts inside the 2px ring, so each reach counts 2 more)
 */
const RING = cn(
  'relative box-border border-2 border-white/20 transition-colors hover:border-white/50',
  HIT_Y[8],
  'after:-inset-x-1.5',
);
const IMDB = `${RING} inline-flex h-8 items-center gap-1.5 rounded-full pr-2.5 pl-3 text-caption font-medium`;
const CIRCLE = `${RING} inline-flex size-8 shrink-0 items-center justify-center rounded-full`;

function ImdbLink({ href, name }: Readonly<{ href: string; name: string }>) {
  const label = `${name} on IMDb`;
  return (
    <a
      aria-label={label}
      className={IMDB}
      href={href}
      rel="noopener noreferrer"
      target="_blank"
    >
      IMDb
      {/* contrast-exempt: the external-link icon */}
      <Icon className="text-white/40" glyph={externalGlyph} size={13} />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

/** Before the links load: the IMDb pill from the person, same height. */
export function LinksFallback({
  imdbId,
  name,
}: Readonly<{ imdbId?: string; name: string }>) {
  if (!imdbId) {
    return null;
  }
  const href = imdbUrl(imdbId);
  return (
    <div className={ROW}>
      <ImdbLink href={href} name={name} />
    </div>
  );
}

/** Wikidata is a source, not a social: not drawn. */
export default async function Links({
  id,
  imdbId,
  name,
}: Readonly<{ id: number; imdbId?: string; name: string }>) {
  const links = await loadLinks(id);
  if (isUnavailable(links)) {
    return <LinksFallback imdbId={imdbId} name={name} />;
  }
  const { imdb: imdbHref, socials } = personLinks(links, imdbId, name);
  if (!imdbHref && socials.length === 0) {
    return null;
  }
  return (
    <div className={ROW}>
      {imdbHref ? <ImdbLink href={imdbHref} name={name} /> : null}
      {socials.map((link) => {
        const title = SOCIAL_LABELS[link.kind];
        return (
          <a
            aria-label={link.label}
            className={CIRCLE}
            href={link.url}
            key={link.kind}
            rel="noopener noreferrer"
            target="_blank"
            title={title}
          >
            <SocialIcon type={link.kind} />
          </a>
        );
      })}
    </div>
  );
}
