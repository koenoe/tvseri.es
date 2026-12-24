'use client';

import type { AppBrandColours } from '@tvseri.es/schemas';
import {
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  chevronDownGlyph,
  chevronLeftGlyph,
} from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import cn from '@/lib/cn';
import { passVars } from '@/lib/connections/passVars';
import type { AppBrand } from '@/lib/connections/services';
import { WIDE_XL } from '@/lib/media/breakpoints';
import useMediaQuery from '@/lib/media/useMediaQuery';
import Pass from './Pass';
import type { WalletSlot } from './WalletContext';

/** The bar's foot from the window's top, where it stays under 1280 */
const BAR_FOOT = 52;

/** The pass's top and foot, for the bar to see go under it */
const EDGE = 'pointer-events-none col-start-1 h-px self-start';

const BACK =
  'relative flex size-11 cursor-pointer items-center justify-center rounded-full bg-white/12 shadow-[inset_0_1px_0_rgb(255_255_255/0.18)] transition-[background-color,scale] duration-150 hover:bg-white/18 active:scale-96';

/** Every button in the bar: 44 high, the same see-through fill */
export const BAR_BUTTON =
  'h-11 gap-2 border-0 bg-white/12 px-4 has-[>svg:first-child]:pl-3.5 text-body-sm font-medium shadow-[inset_0_1px_0_rgb(255_255_255/0.18)] [&>svg]:size-4';

/**
 * An opened pass's bar: the way back and what you came to do, on the ground's
 * own colour once something scrolls under it. The service's name is there only once the pass itself has scrolled under it; on a phone
 * Sync now then leaves its words out, so the name fits. From 1280 it is the
 * panel's first line and goes with it: the pass says its own name right below.
 */
function PassBar({
  action,
  name,
  onBack,
}: Readonly<{
  action: (away: boolean) => ReactNode;
  name: string;
  onBack: () => void;
}>) {
  const head = useRef<HTMLElement>(null);
  const foot = useRef<HTMLElement>(null);
  // Its top is under the bar: the bar needs a ground, or words run through
  // its buttons. Its foot too: the name is the bar's to say
  const [under, setUnder] = useState(false);
  const [gone, setAway] = useState(false);
  const wide = useMediaQuery(WIDE_XL);
  const away = gone && !wide;
  // What the viewer scrolled, not an event of ours
  useEffect(() => {
    if (
      wide ||
      !head.current ||
      !foot.current ||
      !('IntersectionObserver' in window)
    ) {
      return;
    }
    const page = head.current.closest('[data-pass-page]');
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const box = entry.boundingClientRect;
          const set = entry.target === head.current ? setUnder : setAway;
          // Shut, laid out ahead or not at all: as it opens, the pass is there
          set(
            page?.hasAttribute('data-on') === true &&
              !entry.isIntersecting &&
              box.top < (entry.rootBounds?.top ?? BAR_FOOT) + 8,
          );
        }
      },
      { rootMargin: `-${BAR_FOOT}px 0px 0px 0px` },
    );
    observer.observe(head.current);
    observer.observe(foot.current);
    return () => observer.disconnect();
  }, [wide]);
  const scrim = cn(
    'before:pointer-events-none before:absolute before:-inset-x-gutter before:-top-5 before:-bottom-4 before:-z-1 before:bg-linear-to-b before:from-(--pass-bar) before:from-70% before:to-transparent before:transition-opacity before:duration-180',
    under && !wide ? 'before:opacity-100' : 'before:opacity-0',
  );
  const title = cn(
    'truncate px-2 text-center text-[17px]/6 font-semibold transition-opacity duration-180',
    away ? 'opacity-100' : 'opacity-0',
  );
  const bar = cn(
    'sticky top-[calc(8px+var(--pill-room))] z-2 col-start-1 row-span-full row-start-1 grid h-11 grid-cols-[1fr_auto_1fr] items-center self-start transition-[--pill-room] duration-240 ease-sheet header-floating:max-xl:[--pill-room:68px] header-floating:max-xl:md:[--pill-room:80px] xl:relative xl:top-0',
    scrim,
  );
  const label = `Put ${name} back`;
  return (
    <>
      <div className={bar} data-pass-bar="">
        <button
          aria-label={label}
          className={BACK}
          onClick={onBack}
          type="button"
        >
          <Icon className="xl:hidden" glyph={chevronDownGlyph} size={20} />
          <Icon className="max-xl:hidden" glyph={chevronLeftGlyph} size={20} />
        </button>
        <span aria-hidden="true" className={title}>
          {name}
        </span>
        <span className="justify-self-end">{action(away)}</span>
      </div>
      <i aria-hidden="true" className={cn(EDGE, 'row-start-3')} ref={head} />
      <i aria-hidden="true" className={cn(EDGE, 'row-start-4')} ref={foot} />
    </>
  );
}

/**
 * What opens with a pass (`DESIGN.md`, Connected apps): its ground behind
 * everything, its bar, and its blocks under it. Under 1280 the pass itself
 * moves between the bar and the blocks; from 1280 all of it is a panel
 * beside the list, with the same pass drawn once more in it (`face`).
 * `pass.css` lays it out and `passFlight` moves it, by these attributes.
 */
export default function OpenedPass({
  action,
  children,
  colours,
  face,
  id,
  name,
  slot,
}: Readonly<{
  /** The bar's right end; `away`: the pass has scrolled under the bar */
  action: (away: boolean) => ReactNode;
  /** The blocks, in order */
  children: ReactNode;
  colours: AppBrandColours;
  /** The pass's head and face, for the panel */
  face: ReactNode;
  id: AppBrand;
  name: string;
  slot: WalletSlot;
}>) {
  // `data-on` after the first commit is the flight's
  const [on] = useState(slot.opened && slot.open ? '' : undefined);
  const shut = on === undefined;
  const near = slot.near ? '' : undefined;
  const style = passVars(colours) as CSSProperties;
  const back = () => slot.press?.();
  // Anywhere on the pass but on what can be pressed puts it back
  const pressed = (event: MouseEvent<HTMLElement>) => {
    const { target } = event;
    if (target instanceof Element && !target.closest('a,button,input,label')) {
      back();
    }
  };
  return (
    <>
      <div
        aria-hidden="true"
        className="pass-opened pointer-events-none absolute inset-x-0 -top-16 bottom-0 -z-1 mask-b-from-[calc(100%-180px)] md:-top-20 xl:hidden"
        data-on={on}
        data-pass-ground={id}
        style={style}
      />
      {/* Inert until it opens: the flight's from the first commit too */}
      <div
        data-near={near}
        data-on={on}
        data-pass-page={id}
        inert={shut}
        style={style}
      >
        <div
          className="max-xl:contents xl:transition-[--pill-room] xl:duration-240 xl:ease-sheet xl:header-floating:[--pill-room:64px]"
          data-pass-sticks=""
        >
          <i
            aria-hidden="true"
            className="pass-opened absolute inset-0 origin-top rounded-[22px] max-xl:hidden"
            data-pass-panel=""
          />
          {/* It reaches 412 to the left (`ROOM`), over the list, and is cut
              to the panel: the pass flies in from its row inside it. Never a
              scroller: the panel is as high as this, and the page scrolls */}
          <div
            className="max-xl:contents xl:relative xl:z-0 xl:-ml-[412px] xl:grid xl:grid-cols-[minmax(0,1fr)] xl:grid-rows-[44px_20px_auto_12px_auto] xl:content-start xl:pt-4 xl:pr-6 xl:pb-8 xl:pl-[436px] xl:[clip-path:inset(0_0_0_412px_round_22px)]"
            data-pass-inner=""
          >
            <PassBar action={action} name={name} onBack={back} />
            {/* Its end lines are named: `auto` would be the page's foot, and
                the light would stand behind the blocks */}
            <i
              aria-hidden="true"
              className="pass-halo pointer-events-none absolute -z-1 col-start-1 col-end-2 row-start-3 row-end-4 h-165 w-[calc(144%+320px)] max-w-none self-center justify-self-center max-md:w-200"
              data-pass-halo=""
            />
            <div
              className="relative z-1 col-start-1 row-start-3 max-xl:hidden"
              data-pass-copy=""
            >
              <Pass colours={colours} onPress={pressed}>
                {face}
              </Pass>
            </div>
            <div
              className="col-start-1 row-start-5 flex flex-col gap-3 max-xl:pb-12"
              data-pass-blocks=""
            >
              {children}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
