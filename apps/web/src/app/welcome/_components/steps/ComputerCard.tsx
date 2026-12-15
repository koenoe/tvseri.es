import ButtonLink from '@/components/ui/button/ButtonLink';
import CopyButton from '@/components/ui/button/CopyButton';
import { CARD_PAD, CARD_SURFACE } from '@/components/ui/card/cardStyles';
import { externalGlyph, laptopGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import cn from '@/lib/cn';
import { fill, WELCOME_COPY } from '@/lib/welcome/copy';

import type { WelcomeDevice } from '../../_data/loadWelcome';

const CARD_CLASS = cn(
  CARD_SURFACE,
  CARD_PAD,
  'flex flex-col items-start gap-5 md:p-7',
);

/**
 * Off desktop Chromium, the services connect on a computer: the link to
 * copy across, and Settings for when the member is there.
 */
export default function ComputerCard({
  device,
  path,
  siteUrl,
}: Readonly<{ device: WelcomeDevice; path: string; siteUrl: string }>) {
  const computer = WELCOME_COPY.history.computer;
  const browser =
    device === 'phone' ? computer.browserPhone : computer.browserAny;
  const body = fill(computer.body, { browser });
  const linkUrl = `${siteUrl}${path}`;
  return (
    <div className={CARD_CLASS}>
      <div className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-12 bg-white/8 text-white/80">
          <Icon glyph={laptopGlyph} size={20} />
        </span>
        <h2 className="text-title-3 text-white">{computer.title}</h2>
      </div>
      <p className="text-body-sm text-white/80">{body}</p>
      <p className="text-caption text-white/60">{computer.waits}</p>
      <div className="flex flex-wrap items-center gap-2.5 pt-1">
        <CopyButton copied={computer.copied} text={linkUrl}>
          {computer.copy}
        </CopyButton>
        <ButtonLink href={path} icon={externalGlyph} size="md" variant="quiet">
          {computer.settings}
        </ButtonLink>
      </div>
    </div>
  );
}
