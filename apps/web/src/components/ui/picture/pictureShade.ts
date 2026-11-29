import { isKnownColor } from '@tvseri.es/utils';
import type { CSSProperties } from 'react';

/**
 * How much of the picture's colour the shade keeps (the rest is black), so
 * the shade reads as the picture rather than black. The API serves the
 * colour as a page ground (white at 60% reads on it at 4.5:1); at half of
 * even the brightest of those, white text keeps 4.5:1 wherever the shade is
 * 65% or more, over a white picture too.
 */
export const PICTURE_SHADE_SHARE = 0.5;

/**
 * The shade's colour for a picture whose shade follows it (Did you know,
 * and every title-art shade: `TitleArtShade`): the picture's colour (the
 * API's `backdropColor`), darkened, as `--picture-shade` on the element
 * holding the picture and its shade. The shades read it with a near-black
 * fallback, so without a known colour ('#000000', missing or not a
 * six-digit hex) nothing is set and the shade stays near-black.
 */
export function pictureShade(
  color: string | undefined,
): CSSProperties | undefined {
  if (!isKnownColor(color)) {
    return undefined;
  }
  const mix = `color-mix(in srgb, ${color.toLowerCase()} ${PICTURE_SHADE_SHARE * 100}%, black)`;
  return { '--picture-shade': mix } as CSSProperties;
}
