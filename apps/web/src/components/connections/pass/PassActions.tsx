'use client';

import Button from '@/components/ui/button/Button';
import { refreshGlyph } from '@/components/ui/icon/glyphs';
import type usePairing from '../usePairing';

/** Connect again, on a signed-out pass's head (`sm`) and its face (`md`) */
export function ConnectAgain({
  label,
  pairing,
  size,
}: Readonly<{
  label: string;
  pairing: ReturnType<typeof usePairing>;
  size: 'md' | 'sm';
}>) {
  const icon = size === 'md' ? refreshGlyph : undefined;
  return (
    <Button
      icon={icon}
      onClick={pairing.connect}
      pending={pairing.minting}
      size={size}
      variant="primary"
    >
      {label}
    </Button>
  );
}

/** Review, on a live pass's head: it opens with its list out */
export function ReviewCue({
  label,
  onPress,
}: Readonly<{ label: string; onPress: () => void }>) {
  return (
    <Button onClick={onPress} size="sm" variant="tonal">
      {label}
    </Button>
  );
}
