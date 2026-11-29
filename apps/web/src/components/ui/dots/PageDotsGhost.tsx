import cn from '@/lib/cn';

import { DOT_BOX, DOT_PX, DOTS_ROW, DOTS_STRIP, PILL_BOX } from './dotStyles';
import { dotWindow } from './dotWindow';

/**
 * `PageDots`' placeholder: its row and the dots it shows for `count`, the
 * first one current (the window, `dotWindow`), each in the ghost `fill` the
 * placeholder uses (pulsing on its own, or in a block that pulses). Renders
 * on the server.
 */
export default function PageDotsGhost({
  count,
  fill,
}: Readonly<{ count: number; fill: string }>) {
  const pill = cn(PILL_BOX, fill);
  const dot = cn(DOT_BOX, fill);
  const dots = dotWindow(0, count).sizes.flatMap((size, index) => {
    if (index === 0) {
      return <span className={pill} key={index} />;
    }
    const style = { scale: String(size / DOT_PX) } as const;
    return size > 0 ? <span className={dot} key={index} style={style} /> : [];
  });
  return (
    <span className={DOTS_ROW}>
      <span className={DOTS_STRIP}>{dots}</span>
    </span>
  );
}
