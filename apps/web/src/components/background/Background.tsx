import BackgroundDynamic from './BackgroundDynamic';
import BackgroundStatic from './BackgroundStatic';

export type BackgroundProps = Readonly<{
  animated?: boolean;
  color: string;
  image?: string;
  priority?: boolean;
}>;

/**
 * A page's backdrop: the image with the hero shade in the page colour
 * (`HeroArt`). `animated` crossfades when the store changes.
 */
export default function Background({
  animated = false,
  color,
  image,
  priority = false,
}: BackgroundProps) {
  return animated ? (
    <BackgroundDynamic priority={priority} />
  ) : (
    <BackgroundStatic color={color} image={image} priority={priority} />
  );
}
