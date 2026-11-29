import ButtonLink from '@/components/ui/button/ButtonLink';
import { plusGlyph } from '@/components/ui/icon/glyphs';
import { EXTENSION_STORE_URL } from '@/lib/extension/extension';

/** The Chrome Web Store listing, in a new tab */
export default function AddToChrome({
  className,
}: Readonly<{ className?: string }>) {
  return (
    <ButtonLink
      className={className}
      href={EXTENSION_STORE_URL}
      icon={plusGlyph}
      rel="noopener noreferrer"
      target="_blank"
      variant="primary"
    >
      Add to Chrome
      <span className="sr-only"> (opens in a new tab)</span>
    </ButtonLink>
  );
}
