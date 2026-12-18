'use client';

import Image from 'next/image';
import { type ComponentProps, type ReactNode, useState } from 'react';

/**
 * A `next/image` that draws `fallback` in its place once it fails, so a
 * missing poster shows the shared placeholder, never the browser's broken
 * image. `next/image` replays an error that came before hydration, so a
 * failure in the streamed HTML lands here too. A new `src` tries again.
 */
export default function FallbackImage({
  fallback,
  ...image
}: Readonly<ComponentProps<typeof Image> & { fallback: ReactNode }>) {
  const src = typeof image.src === 'string' ? image.src : null;
  const [failed, setFailed] = useState<string | null>(null);
  if (src !== null && failed === src) {
    return fallback;
  }
  const onError = () => setFailed(src);
  return <Image {...image} onError={onError} />;
}
