import Image from 'next/image';
import type { CSSProperties } from 'react';

import { stillScrims } from './scrims';
import type { ErrorBackdrop, ErrorStill } from './stills';
import TestCard from './TestCard';

/**
 * The picture behind an error page. The offline page draws the CSS test card
 * instead (no network needed); a still not picked yet draws nothing, so the
 * picture fades in when it lands. Decorative.
 */
export default function ErrorScene({
  backdrop,
}: Readonly<{ backdrop: ErrorBackdrop }>) {
  const scrims = stillScrims(backdrop.ground);
  const picture =
    'image' in backdrop ? (
      <Still still={backdrop} />
    ) : 'id' in backdrop ? (
      <TestCard />
    ) : null;
  return (
    <>
      {picture ? (
        <div className="absolute inset-x-0 top-0 -z-20 h-130 transition-opacity duration-500 starting:opacity-0 md:inset-0 md:h-auto">
          {picture}
        </div>
      ) : null}
      <span
        aria-hidden
        className="absolute inset-0 -z-10 max-md:hidden"
        style={scrims.desktop}
      />
      <span
        aria-hidden
        className="absolute inset-x-0 top-0 -z-10 h-130.25 md:hidden"
        style={scrims.phone}
      />
    </>
  );
}

function Still({ still }: Readonly<{ still: ErrorStill }>) {
  const desktop: CSSProperties = { objectPosition: still.position };
  const phone: CSSProperties = { objectPosition: still.phonePosition };
  // A bundled still is one file; a TMDB backdrop gets the loader's widths
  const bundled = typeof still.image !== 'string';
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
        unoptimized={bundled}
      />
      <Image
        alt=""
        className="object-cover md:hidden"
        fill
        loading="eager"
        sizes="100vw"
        src={still.image}
        style={phone}
        unoptimized={bundled}
      />
    </>
  );
}
