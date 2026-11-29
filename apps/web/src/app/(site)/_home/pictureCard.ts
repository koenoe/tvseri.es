import { PICTURE_SURFACE } from '@/components/ui/picture/pictureSurface';

/**
 * A rounded card with a picture under its content (From the archive, Did you
 * know, Next big premiere). Where the card lands on a part pixel, a layer
 * that ends exactly on its edge covers that edge row only partly and the
 * bright picture shows through as a hairline; at the rounded corners each
 * layer is also clipped on its own, so the picture shows through its shade
 * in the corners' part pixels. So the picture's layers reach a pixel past
 * the card and are drawn as one layer, clipped once (`PICTURE_BLEED`), and a
 * one-pixel ring in the card's own colour closes the edge above everything.
 * The card sets that colour as `--picture-edge` (on `::before`). Over that
 * opaque ring lies the site's picture rim (`image-rim`, on `::after`), so a
 * bright picture ends on the same neutral edge as every other picture
 * rather than on a dark line.
 */
export const PICTURE_CARD =
  'image-rim relative isolate overflow-hidden before:pointer-events-none before:absolute before:inset-0 before:z-3 before:rounded-[inherit] before:shadow-[inset_0_0_0_1px_var(--picture-edge)] after:z-3';

/**
 * The picture and its shade: a pixel past the card on every side, one
 * surface (`PICTURE_SURFACE`), so the card's rounded corners clip them
 * together
 */
export const PICTURE_BLEED = `absolute -inset-px ${PICTURE_SURFACE}`;
