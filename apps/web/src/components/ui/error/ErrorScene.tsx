import Image from 'next/image';
import type { CSSProperties } from 'react';

import cn from '@/lib/cn';

import { stillScrims } from './scrims';
import type { ErrorBackdrop, ErrorStill } from './stills';
import TestCard from './TestCard';

const FADE = 'transition-opacity duration-500 starting:opacity-0';

/**
 * The picture behind an error page. The offline page draws the CSS test card
 * instead (no network needed); a still not picked yet draws nothing but the
 * page's ground. Decorative.
 */
export default function ErrorScene({
  backdrop,
  pickedInBrowser,
}: Readonly<{
  backdrop: ErrorBackdrop;
  /**
   * The still lands on a page already on screen (`ErrorState`): its scrims
   * fade in with it, as they're in its ground, and with reduced motion it
   * swaps in at once.
   */
  pickedInBrowser: boolean;
}>) {
  const picture =
    'image' in backdrop ? (
      <Still still={backdrop} />
    ) : 'id' in backdrop ? (
      <TestCard />
    ) : null;
  if (!picture) {
    return null;
  }
  const scrims = stillScrims(backdrop.ground);
  const landing = pickedInBrowser && 'motion-reduce:transition-none';
  const frame = cn(
    'absolute inset-x-0 top-0 -z-20 h-130 md:inset-0 md:h-auto',
    FADE,
    landing,
  );
  const scrimFade = pickedInBrowser && cn(FADE, landing);
  const desktopScrim = cn('absolute inset-0 -z-10 max-md:hidden', scrimFade);
  const phoneScrim = cn(
    'absolute inset-x-0 top-0 -z-10 h-130.25 md:hidden',
    scrimFade,
  );
  return (
    <>
      <div className={frame}>{picture}</div>
      <span aria-hidden className={desktopScrim} style={scrims.desktop} />
      <span aria-hidden className={phoneScrim} style={scrims.phone} />
    </>
  );
}

function Still({ still }: Readonly<{ still: ErrorStill }>) {
  const desktop: CSSProperties = { objectPosition: still.position };
  const phone: CSSProperties = { objectPosition: still.phonePosition };
  return (
    <>
      <Image
        alt=""
        className="object-cover max-md:hidden"
        fill
        loading="eager"
        sizes="100vw"
        src={still.image}
        style={desktop}
        unoptimized
      />
      <Image
        alt=""
        className="object-cover md:hidden"
        fill
        loading="eager"
        sizes="100vw"
        src={still.image}
        style={phone}
        unoptimized
      />
    </>
  );
}
