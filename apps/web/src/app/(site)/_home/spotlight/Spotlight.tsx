import type { TvSeries } from '@tvseri.es/schemas';
import { toSlide } from '@/lib/home/slide';
import { HOME_GROUND } from './ground';
import SpotlightCarousel from './SpotlightCarousel';

/**
 * The server keeps the client island small: each show is reduced to what a
 * slide draws (hook line, labels, safe colour) here.
 */
export default function Spotlight({
  day,
  items,
}: Readonly<{
  /** the page's day (`YYYY-MM-DD`), for the hook line */
  day?: string;
  items: ReadonlyArray<TvSeries>;
}>) {
  if (items.length === 0) {
    return null;
  }
  const slides = items.map((series, index) => toSlide(series, index, day));
  // The first slide's colour paints with the streamed HTML, before any JS
  // (validated hex: toSlide runs toPageColor)
  const ground = `:root{${HOME_GROUND}:${slides[0]?.color}}`;
  return (
    <>
      <style>{ground}</style>
      <SpotlightCarousel slides={slides} />
    </>
  );
}
