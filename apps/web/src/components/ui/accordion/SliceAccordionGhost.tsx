import { Ghost, PULSE, TextLine } from '@/components/ui/ghost/ghosts';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import { titleArt } from '@/components/ui/title/titleArtSpec';
import cn from '@/lib/cn';

import { ACCORDION, SLICE } from './sliceLayout';

const ROW = cn(ACCORDION, PULSE);
const SLICE_GHOST = cn(SLICE, 'rounded-12', GHOST_FILL);
const LOGO = cn(titleArt({ variant: 'feature' }).logo.box, 'rounded-8');

export default function SliceAccordionGhost({
  slices,
}: Readonly<{ slices: number }>) {
  return (
    <div aria-hidden="true" className={ROW}>
      {Array.from({ length: slices }, (_, index) => {
        const first = index === 0;
        return (
          <div className={SLICE_GHOST} data-open={first} key={index}>
            {first ? (
              <span className="absolute right-4 bottom-5 left-4 flex flex-col gap-[18px] xl:right-auto xl:bottom-[26px] xl:left-6 xl:w-[440px]">
                <Ghost className={LOGO} />
                <TextLine className="text-meta" width="w-48" />
              </span>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
