import cn from '@/lib/cn';

import { NEST_NAME, nestClass, WALL_COVERED } from './layout';
import type { WallNames } from './SliderFace';

/** The shorter wall in each longer one's corner: its name, and a press zooms in */
export default function WallCorners({
  covered,
  level,
  names,
  onZoom,
}: Readonly<{
  /** A picture lies open over the wall */
  covered: boolean;
  level: number;
  names: ReadonlyArray<WallNames>;
  onZoom: (level: number) => void;
}>) {
  return names.slice(1).map((_, shorter) => {
    const longer = shorter + 1;
    const away = longer !== level || covered;
    const corner = cn(nestClass(longer), covered && WALL_COVERED);
    const name = names[shorter]?.long;
    const zoomIn = () => onZoom(shorter);
    return (
      <button
        className={corner}
        inert={away}
        key={name}
        onClick={zoomIn}
        type="button"
      >
        <span className={NEST_NAME}>{name}</span>
      </button>
    );
  });
}
