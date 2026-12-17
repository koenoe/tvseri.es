import ButtonLink from '@/components/ui/button/ButtonLink';
import { updateGlyph } from '@/components/ui/icon/glyphs';
import { EXTENSION_WORDS } from '@/lib/extension/extensionWords';

/** The extension's page says how to update it (the store updates on its own clock) */
export default function UpdateExtension({
  className,
}: Readonly<{ className?: string }>) {
  return (
    <ButtonLink
      className={className}
      href="/extension"
      icon={updateGlyph}
      variant="primary"
    >
      {EXTENSION_WORDS.update}
    </ButtonLink>
  );
}
