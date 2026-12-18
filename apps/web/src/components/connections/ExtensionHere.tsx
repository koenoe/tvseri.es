'use client';

import { checkGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import { EXTENSION_WORDS } from '@/lib/extension/extensionWords';
import { useExtensionPing } from '@/lib/extension/useExtension';

/**
 * The extension, there and answering: one quiet line at the end of Connected
 * apps' title from 1280, in place of its card. Anything it still needs is
 * the card's to say (`ExtensionCard`).
 */
export default function ExtensionHere() {
  const ping = useExtensionPing(true, 'supported');
  if (
    ping.state === 'checking' ||
    ping.state === 'unsupported' ||
    !ping.found
  ) {
    return null;
  }
  return (
    <p className="flex items-center gap-2 text-meta whitespace-nowrap text-white/80 tabular-nums">
      <Icon glyph={checkGlyph} size={14} />
      {EXTENSION_WORDS.name} {ping.found.version}
    </p>
  );
}
