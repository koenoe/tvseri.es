import ButtonLink from '@/components/ui/button/ButtonLink';
import CopyButton from '@/components/ui/button/CopyButton';
import {
  CARD_PAD,
  CARD_RADIUS,
  CARD_SURFACE,
} from '@/components/ui/card/cardStyles';
import { ButtonFace, TextGhost } from '@/components/ui/ghost/ghosts';
import {
  copyGlyph,
  externalGlyph,
  laptopGlyph,
} from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import { GHOST_FILL, GHOST_FILL_OVER } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';
import { fill, WELCOME_COPY } from '@/lib/welcome/copy';

import type { WelcomeDevice } from '../../_data/loadWelcome';

const CARD_BOX = cn(CARD_PAD, 'flex flex-col items-start gap-5 md:p-7');
const CARD_CLASS = cn(CARD_SURFACE, CARD_BOX);
const GHOST_CLASS = cn(CARD_RADIUS, CARD_BOX, GHOST_FILL);
const MARK = cn('size-10 rounded-12', GHOST_FILL_OVER);
const TITLE = 'text-title-3 text-white';
const BODY = 'text-body-sm text-white/80';
const WAITS = 'text-caption text-white/60';
const ACTIONS = 'flex flex-wrap items-center gap-2.5 pt-1';

/** Its words for a phone or another computer's browser */
const bodyFor = (device: 'computer' | 'phone') => {
  const computer = WELCOME_COPY.history.computer;
  const browser =
    device === 'phone' ? computer.browserPhone : computer.browserAny;
  return fill(computer.body, { browser });
};

/**
 * Its body in the static shell, for the device on `<html>`
 * (`applyWelcomeStep`); each step's own when it knows it (`device`)
 */
const SHELL_BODY = {
  computer: 'hidden [html[data-welcome-device=computer]_&]:inline',
  phone: '[html[data-welcome-device=computer]_&]:hidden',
} as const;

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
  const body = bodyFor(device === 'phone' ? 'phone' : 'computer');
  const linkUrl = `${siteUrl}${path}`;
  return (
    <div className={CARD_CLASS}>
      <div className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-12 bg-white/8 text-white/80">
          <Icon glyph={laptopGlyph} size={20} />
        </span>
        <h2 className={TITLE}>{computer.title}</h2>
      </div>
      <p className={BODY}>{body}</p>
      <p className={WAITS}>{computer.waits}</p>
      <div className={ACTIONS}>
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

/**
 * The card before the step streams in: its words unseen, in its own
 * classes, and its two buttons' faces. Without `device` (the static shell)
 * the body is the one for the device on `<html>`.
 */
export function ComputerCardGhost({
  device,
}: Readonly<{ device?: 'computer' | 'phone' }>) {
  const computer = WELCOME_COPY.history.computer;
  const body = device ? (
    bodyFor(device)
  ) : (
    <>
      <span className={SHELL_BODY.phone}>{bodyFor('phone')}</span>
      <span className={SHELL_BODY.computer}>{bodyFor('computer')}</span>
    </>
  );
  return (
    <div aria-hidden="true" className={GHOST_CLASS}>
      <div className="flex items-center gap-3">
        <span className={MARK} />
        <TextGhost as="div" className={TITLE}>
          {computer.title}
        </TextGhost>
      </div>
      <TextGhost className={BODY}>{body}</TextGhost>
      <TextGhost className={WAITS}>{computer.waits}</TextGhost>
      <div className={ACTIONS}>
        <ButtonFace icon={copyGlyph} size="md" variant="tonal">
          {computer.copy}
        </ButtonFace>
        <ButtonFace icon={externalGlyph} size="md" variant="quiet">
          {computer.settings}
        </ButtonFace>
      </div>
    </div>
  );
}
