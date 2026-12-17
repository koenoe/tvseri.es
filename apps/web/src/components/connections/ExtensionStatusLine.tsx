'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';

import { HIT_Y } from '@/components/ui/button/hitArea';
import { extensionGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import cn from '@/lib/cn';
import type { BrowserSupport } from '@/lib/extension/browserSupport';
import { EXTENSION_STORE_URL } from '@/lib/extension/extension';
import { EXTENSION_WORDS } from '@/lib/extension/extensionWords';
import { useExtensionPing } from '@/lib/extension/useExtension';

import LineSkeleton from './LineSkeleton';
import {
  EXTENSION_NOTE_CLASS,
  EXTENSION_NOTE_DOT,
  EXTENSION_NOTE_ICON,
  EXTENSION_NOTE_TEXT,
} from './layout';

/**
 * Clipped sideways only (`clip` keeps the other axis visible), so the
 * links' reach above and below isn't cut off with the overflow
 */
const TEXT = cn(EXTENSION_NOTE_TEXT, 'overflow-x-clip text-ellipsis');
/** An inline link in the 20px line, reaching about 40px to the pointer */
const LINK = `relative font-medium text-white/80 underline decoration-white/30 underline-offset-3 transition-colors hover:text-white ${HIT_Y[12]}`;

/**
 * Each answer fades in over the bar or the answer before it (200ms); the
 * bar itself doesn't, as the placeholder already drew it
 */
const ANSWER = 'transition-opacity duration-200 ease-out starting:opacity-0';

/** Asked again when the tab shows, so an install in another tab is seen. */
export default function ExtensionStatusLine({
  browser,
}: Readonly<{ browser: BrowserSupport }>) {
  const ping = useExtensionPing(true, browser);
  let state: ReactNode;
  let answer = 'missing';
  if (ping.state === 'checking') {
    state = <LineSkeleton className="w-40" />;
    answer = 'checking';
  } else if (ping.state === 'unsupported') {
    state = EXTENSION_WORDS.needsChrome;
    answer = 'unsupported';
  } else if (ping.found) {
    state = EXTENSION_WORDS.installed(ping.found.version);
    answer = 'installed';
  } else {
    state = (
      <>
        {EXTENSION_WORDS.notInstalled} ·{' '}
        <a
          className={LINK}
          href={EXTENSION_STORE_URL}
          rel="noopener noreferrer"
          target="_blank"
        >
          Add to Chrome<span className="sr-only"> (opens in a new tab)</span>
        </a>
      </>
    );
  }
  const answerClass = answer === 'checking' ? undefined : ANSWER;
  return (
    <p className={EXTENSION_NOTE_CLASS} role="status">
      <span className={EXTENSION_NOTE_ICON}>
        <Icon glyph={extensionGlyph} size={14} />
      </span>
      <span className={TEXT}>
        <Link className={LINK} href="/extension">
          {EXTENSION_WORDS.name}
        </Link>
        <span className={EXTENSION_NOTE_DOT}> · </span>
        <span className={answerClass} key={answer}>
          {state}
        </span>
      </span>
    </p>
  );
}
