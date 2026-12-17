'use client';

import { type ConnectionService, isManualSync } from '@tvseri.es/schemas';

import { APP_NAMES } from '@/components/brand/appNames';
import UpdateExtension from '@/components/extension/UpdateExtension';
import { checkGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import { type BrowserDevice, supportOn } from '@/lib/extension/browserSupport';
import {
  type ExtensionCardState,
  extensionCardState,
} from '@/lib/extension/extensionCard';
import {
  computerHereBody,
  EXTENSION_WORDS,
  waitingReasons,
} from '@/lib/extension/extensionWords';
import { useExtensionPing } from '@/lib/extension/useExtension';
import { WELCOME_COPY } from '@/lib/welcome/copy';

import {
  CARD_ACTIONS,
  CARD_WHY,
  CardHead,
  EXTENSION_MARK,
  EXTENSION_NAME,
  RAIL_CARD,
  RAIL_CARD_SLIM,
} from './cardParts';
import ExtensionCardGhost from './ExtensionCardGhost';
import MissingExtensionCard from './MissingExtensionCard';
import OnComputerCard from './OnComputerCard';

/** Each answer fades in over the ghost or the answer before it (200ms) */
const ANSWER = 'transition-opacity duration-200 ease-out starting:opacity-0';

/** Installed: a tick closes the line (the words say it too) */
const TICK = (
  <span
    aria-hidden="true"
    className="flex size-7 shrink-0 items-center justify-center rounded-full bg-white/10"
  >
    <Icon glyph={checkGlyph} size={14} />
  </span>
);

function Answer({
  device,
  state,
}: Readonly<{ device: BrowserDevice; state: ExtensionCardState }>) {
  switch (state.kind) {
    case 'checking':
      return <ExtensionCardGhost />;
    case 'unsupported': {
      const words = WELCOME_COPY.history.computer;
      const browser =
        device === 'phone' ? words.browserPhone : words.browserAny;
      return <OnComputerCard body={computerHereBody(browser)} />;
    }
    case 'present':
      return (
        <div className={RAIL_CARD_SLIM}>
          <CardHead
            lead={EXTENSION_MARK}
            name={EXTENSION_NAME}
            sub={EXTENSION_WORDS.installed(state.version)}
            trail={TICK}
          />
        </div>
      );
    case 'missing':
      return <MissingExtensionCard />;
    case 'outdated': {
      const verb = isManualSync(state.service) ? 'sync' : 'connect';
      const reason = waitingReasons(verb, APP_NAMES[state.service]).outdated;
      return (
        <div className={RAIL_CARD}>
          <CardHead
            lead={EXTENSION_MARK}
            name={EXTENSION_NAME}
            sub={EXTENSION_WORDS.installed(state.version)}
          />
          <p className={CARD_WHY}>{reason}</p>
          <div className={CARD_ACTIONS}>
            <UpdateExtension />
          </div>
        </div>
      );
    }
  }
}

/**
 * The extension's one card on Connected apps (`passes-spec` §1.6), from the
 * page-wide ping (asked again when the tab shows, so an install in another
 * tab is seen). `device` is the server's call from the request's headers, so
 * another browser paints its computer card from the first frame.
 * `services`: the ones the page offers, in its order, for which one an old
 * build can't take.
 */
export default function ExtensionCard({
  device,
  services,
}: Readonly<{
  device: BrowserDevice;
  services?: ReadonlyArray<ConnectionService>;
}>) {
  const ping = useExtensionPing(true, supportOn(device));
  const state = extensionCardState(ping, services);
  const answerClass = state.kind === 'checking' ? undefined : ANSWER;
  return (
    <div aria-live="polite" data-extension-card={state.kind}>
      <div className={answerClass} key={state.kind}>
        <Answer device={device} state={state} />
      </div>
    </div>
  );
}
