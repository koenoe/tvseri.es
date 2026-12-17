import FallbackImage from '@/components/ui/picture/FallbackImage';
import { ArtPlaceholder } from '@/components/ui/tile/PosterArt';
import cn from '@/lib/cn';

const PLACEHOLDER = <ArtPlaceholder />;

/**
 * A series' poster on a pass: its last watched, a run's arrivals, the
 * signed-out line's. A dark box holds its place while it loads; without
 * one, or once it fails, the shared poster placeholder.
 */
export default function PassPoster({
  className,
  poster,
  sizes,
  title,
}: Readonly<{
  /** The box: its size and corner */
  className: string;
  poster: string | null;
  sizes: string;
  title: string;
}>) {
  const classes = cn(
    'image-rim relative block flex-none overflow-hidden bg-black shadow-[0_6px_14px_-6px_rgb(0_0_0/0.6)]',
    className,
  );
  return (
    <span className={classes}>
      {poster ? (
        <FallbackImage
          alt={title}
          className="object-cover"
          fallback={PLACEHOLDER}
          fill
          sizes={sizes}
          src={poster}
        />
      ) : (
        PLACEHOLDER
      )}
    </span>
  );
}
