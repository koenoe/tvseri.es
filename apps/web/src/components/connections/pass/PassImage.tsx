import type { ComponentProps } from 'react';

import FallbackImage from '@/components/ui/picture/FallbackImage';
import cn from '@/lib/cn';

/** Still on its way as the page takes over: it fades in. One the browser had is there */
const coming = (image: HTMLImageElement | null) => {
  if (image && !image.complete) {
    image.dataset.coming = '';
  }
};
const arrived = ({
  currentTarget,
}: Readonly<{ currentTarget: HTMLImageElement }>) => {
  delete currentTarget.dataset.coming;
};

/** A picture filling its box on a pass: it fades in over the box's quiet ground */
export default function PassImage({
  className,
  ...image
}: Readonly<
  Omit<ComponentProps<typeof FallbackImage>, 'fill' | 'onLoad' | 'ref'>
>) {
  const classes = cn(
    'transition-opacity duration-220 ease-out data-coming:opacity-0',
    className,
  );
  return (
    <FallbackImage
      {...image}
      className={classes}
      fill
      onLoad={arrived}
      ref={coming}
    />
  );
}
