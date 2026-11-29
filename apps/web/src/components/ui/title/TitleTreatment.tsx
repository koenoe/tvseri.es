import Image from 'next/image';

/**
 * How a show's logo is drawn: its classes (fit, shadow, and its size when it
 * has no box) and its `sizes`. The logo fills `box`; with `width` and
 * `height` it keeps that intrinsic size instead (inside `box` when there is
 * one). Over a picture the look is the place's title-art variant
 * (`titleArtSpec.ts`); a logo that isn't over a picture (the episode modal's)
 * passes its own.
 */
export type TitleLogoLook = Readonly<
  {
    logo: string;
    /** the image's `sizes`: the logo's widest drawn width */
    sizes?: string;
  } & (
    | { box: string; height?: never; width?: never }
    | { box?: string; height: number; width: number }
  )
>;

export type TitleTag = 'h1' | 'h3' | 'span';

export type TitleLogoProps = Readonly<{
  /** the logo's alt: the title, or '' where a link around it names it */
  alt?: string;
  /** the box's element: a heading where the title is the page's or card's heading */
  as?: TitleTag;
  draggable?: boolean;
  loading?: 'eager' | 'lazy';
  look: TitleLogoLook;
  src: string;
  title: string;
}>;

/**
 * The show's logo as `look` draws it, its alt the title. Over a picture,
 * `TitleArt` draws it in the place's variant (and writes the title when
 * there is no logo).
 */
export function TitleTreatmentLogo({
  alt,
  as: Box = 'span',
  draggable,
  loading,
  look,
  src,
  title,
}: TitleLogoProps) {
  const logoAlt = alt ?? title;
  const image =
    look.width === undefined ? (
      <Image
        alt={logoAlt}
        className={look.logo}
        draggable={draggable}
        fill
        loading={loading}
        sizes={look.sizes}
        src={src}
      />
    ) : (
      <Image
        alt={logoAlt}
        className={look.logo}
        draggable={draggable}
        height={look.height}
        loading={loading}
        sizes={look.sizes}
        src={src}
        width={look.width}
      />
    );
  return look.box === undefined ? (
    image
  ) : (
    <Box className={look.box}>{image}</Box>
  );
}
