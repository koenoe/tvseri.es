'use client';

import { useCallback } from 'react';

import CircleButton from '@/components/ui/button/CircleButton';
import { chevronDownGlyph } from '@/components/ui/icon/glyphs';
import { CHANNEL_DOWN, CHANNEL_UP } from '@/lib/home/whatsOn';

export default function ChannelArrows({
  current,
  onTune,
}: Readonly<{ current: number; onTune: (index: number) => void }>) {
  const up = useCallback(() => onTune(current - 1), [current, onTune]);
  const down = useCallback(() => onTune(current + 1), [current, onTune]);
  return (
    <>
      <CircleButton
        className="[&>svg]:rotate-180"
        icon={chevronDownGlyph}
        label={CHANNEL_UP}
        onClick={up}
      />
      <CircleButton
        icon={chevronDownGlyph}
        label={CHANNEL_DOWN}
        onClick={down}
      />
    </>
  );
}
