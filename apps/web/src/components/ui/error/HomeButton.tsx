import ButtonLink from '@/components/ui/button/ButtonLink';
import { homeGlyph } from '@/components/ui/icon/glyphs';

export default function HomeButton({
  children = 'Home',
}: Readonly<{ children?: string }>) {
  return (
    <ButtonLink href="/" icon={homeGlyph} variant="glass">
      {children}
    </ButtonLink>
  );
}
