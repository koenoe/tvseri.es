import cn from '@/lib/cn';
import FallbackImage from '../picture/FallbackImage';

/** A lane row's 2:3 poster (34px in Out now, 36px in Brought in, 40px in a visitor's also-watching row and the calendar's undated tiles, 48px in You both watch, 56px on the airing tickets (Coming up, This week for you)) */
export default function LanePoster({
  className,
  src,
  width,
}: Readonly<{
  className?: string;
  src: string;
  width: 34 | 36 | 40 | 48 | 56;
}>) {
  const height = Math.round((width * 3) / 2);
  const classes = cn(
    'image-outline shrink-0 rounded-[5px] bg-white/6 object-cover',
    className,
  );
  const style = { height, width };
  // Empty, or once it fails: the box alone, never a broken image. A block,
  // as preflight draws the image: a plain span in an inline link (a
  // visitor's also-watching row) drops its height
  const boxClasses = cn('block', classes);
  const placeholder = (
    <span aria-hidden="true" className={boxClasses} style={style} />
  );
  return src ? (
    <FallbackImage
      alt=""
      className={classes}
      fallback={placeholder}
      height={height}
      src={src}
      style={style}
      width={width}
    />
  ) : (
    placeholder
  );
}
