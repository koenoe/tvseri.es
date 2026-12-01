'use client';

import { CONNECTION_SERVICES } from '@tvseri.es/schemas';
import AddToChrome from '@/components/extension/AddToChrome';
import { HowItWorksButton } from '@/components/extension/HowItWorks';
import ButtonLink from '@/components/ui/button/ButtonLink';
import CopyButton from '@/components/ui/button/CopyButton';
import {
  extensionGlyph,
  laptopGlyph,
  plugGlyph,
  updateGlyph,
} from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import type { BrowserSupport } from '@/lib/extension/browserSupport';
import { EXTENSION_STORE_URL } from '@/lib/extension/extension';
import { useExtensionPing } from '@/lib/extension/useExtension';
import { type ExtensionCta, extensionCta } from '../_lib/extensionCta';
import {
  CTA_ROW,
  CTA_STACK,
  CtaSkeleton,
  CtaStatus,
  EdgeNote,
} from './CtaParts';

const UPDATE_LINK =
  'font-medium text-white/80 underline decoration-white/30 underline-offset-3 hover:text-white';

function ConnectButton() {
  return (
    <ButtonLink
      href="/settings/connected-apps"
      icon={plugGlyph}
      variant="primary"
    >
      Connect a service
    </ButtonLink>
  );
}

/** The store listing, in a new tab */
function UpdateNow() {
  return (
    <a
      className={UPDATE_LINK}
      href={EXTENSION_STORE_URL}
      rel="noopener noreferrer"
      target="_blank"
    >
      Update now<span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

function Status({ cta }: Readonly<{ cta: ExtensionCta }>) {
  switch (cta.kind) {
    case 'installed':
      return (
        <CtaStatus>
          <span className="size-2 shrink-0 rounded-full bg-cyan" />
          Installed · {cta.version}
        </CtaStatus>
      );
    case 'outdated':
      return (
        <CtaStatus>
          <Icon glyph={updateGlyph} size={14} />
          <span>
            {cta.latest} is out · Chrome updates it by itself <UpdateNow />
          </span>
        </CtaStatus>
      );
    case 'unsupported':
      return (
        <CtaStatus>
          <Icon glyph={laptopGlyph} size={14} />
          Open this on a computer with Chrome or Edge
        </CtaStatus>
      );
    default:
      return (
        <CtaStatus>
          <Icon glyph={extensionGlyph} size={14} />
          Not installed in this browser
        </CtaStatus>
      );
  }
}

/** The part of /extension that depends on the browser; How it works shows in every state */
export default function ExtensionCtaClient({
  browser,
  latest,
}: Readonly<{
  browser: BrowserSupport;
  /** The version the Store serves; null when unread */
  latest: string | null;
}>) {
  const ping = useExtensionPing(true, browser);
  const cta = extensionCta(ping, CONNECTION_SERVICES, latest);
  if (cta.kind === 'checking') {
    return <CtaSkeleton />;
  }
  const unsupported = cta.kind === 'unsupported';
  const installed = cta.kind === 'installed' || cta.kind === 'outdated';
  let primary = <AddToChrome />;
  if (unsupported) {
    primary = <CopyButton copied="Copied the link">Copy link</CopyButton>;
  } else if (installed) {
    primary = <ConnectButton />;
  }
  return (
    <div className={CTA_STACK}>
      <div className={CTA_ROW}>
        {primary}
        <HowItWorksButton />
      </div>
      <Status cta={cta} />
      <EdgeNote hidden={unsupported} />
    </div>
  );
}
