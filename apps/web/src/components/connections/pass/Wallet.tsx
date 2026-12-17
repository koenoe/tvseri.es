'use client';

import {
  type CSSProperties,
  type ReactNode,
  useCallback,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { followers, slideBelow } from '@/components/motion/slideBelow';
import cn from '@/lib/cn';
import { REDUCED_MOTION } from '@/lib/media/breakpoints';
import { matchesNow } from '@/lib/media/useMediaQuery';
import { type Arrival, arrived, useArrival } from './arrival';
import { WalletContext, type Wallet as WalletValue } from './WalletContext';
import { flipWallet } from './walletFlip';

/** A head behind shows 96: its tile, its name, its status line */
const HEAD = 96;

/**
 * A pass behind is pinned from its head's place to the wallet's foot, under
 * the ones after it; the front one is in the flow, over them all
 */
const BEHIND = 'absolute inset-x-0 bottom-0';
const FRONT = { className: 'relative z-10', style: undefined } as const;

/**
 * The wallet (`passes-spec` §1.2): the passes behind show their heads, 96
 * apart, in the order they were connected; the front one, the newest
 * activity, sits in the flow under them, and every pass behind ends where
 * it ends, so the stack has one bottom edge. A head behind comes to the
 * front when pressed; the front one opens its page in place under the
 * wallet (§1.3), the rest of the page below it. A still wallet (the
 * welcome, §1.1) only stacks: no head to press, no page, no lift.
 */
export default function Wallet({
  children,
  front: first,
  ids,
  opened = null,
  still = false,
}: Readonly<{
  /** Each pass, in `ids`' order (`ServicePass` finds its place by its id) */
  children: ReactNode;
  /** The newest activity's pass */
  front: string;
  /** The passes, in the order they were connected */
  ids: ReadonlyArray<string>;
  /** The pass a link or a problem opens on arrival (`?app=`), in front */
  opened?: string | null;
  /** Stacked only: the welcome has no pages to open */
  still?: boolean;
}>) {
  const [front, setFront] = useState(opened ?? first);
  const [openId, setOpen] = useState<string | null>(opened);
  const [pageNode, setPageNode] = useState<HTMLElement | null>(null);
  // A pass just issued comes to the front with its page open, once
  const arrival = useArrival();
  const [landed, setLanded] = useState<Arrival | null>(null);
  if (arrival && arrival !== landed && ids.includes(arrival.id)) {
    setLanded(arrival);
    setFront(arrival.id);
    if (arrival.open) {
      setOpen(arrival.id);
    }
  }
  // Committed: the store lets it go (a ref, so no effect; a new arrival is
  // a new callback, so React calls it again)
  const stack = useRef<HTMLDivElement | null>(null);
  const consume = useCallback(
    (node: HTMLDivElement | null) => {
      stack.current = node;
      if (landed) {
        arrived(landed);
      }
    },
    [landed],
  );
  const base = useId();
  const pageId = `${base}-page`;
  const shown = ids.includes(front) ? front : (ids[0] ?? first);
  // A page whose pass left (a Disconnect) is shut; a still wallet has none
  const open = !still && openId === shown ? openId : null;
  const behind = ids.filter((id) => id !== shown);
  // The stack reorders: each pass slides from where it was drawn (FLIP).
  // A layout effect, as it must read the new places before they paint
  const order = [shown, ...behind].join(' ');
  const tops = useRef(new Map<string, number>());
  // The wallet's height as last laid out, so what sits under it can slide
  // by however much a reorder changed it (a taller pass in front, a page
  // shut): the observer reports after layout, so it still holds the old one
  const block = useRef<HTMLDivElement | null>(null);
  const height = useRef<number | null>(null);
  const measure = useCallback((node: HTMLDivElement | null) => {
    block.current = node;
    if (!node || typeof ResizeObserver === 'undefined') {
      return;
    }
    height.current = node.offsetHeight;
    const observer = new ResizeObserver(() => {
      height.current = node.offsetHeight;
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new order is what moves the passes
  useLayoutEffect(() => {
    const reduced = matchesNow(REDUCED_MOTION);
    if (stack.current) {
      flipWallet(stack.current, tops.current, reduced);
    }
    const node = block.current;
    if (node && height.current !== null) {
      const now = node.offsetHeight;
      const rect = node.getBoundingClientRect();
      slideBelow(followers(), rect, height.current - now, reduced);
      height.current = now;
    }
  }, [order]);
  const slotOf = useCallback<WalletValue['slotOf']>(
    (id) => {
      const index = behind.indexOf(id);
      if (index === -1 && id !== shown) {
        return null;
      }
      const isFront = id === shown;
      return {
        arrival: landed?.id === id ? landed : null,
        depth: isFront ? 'front' : 'behind',
        open: isFront && open === id,
        pageId,
        pageNode,
        place: isFront
          ? FRONT
          : {
              className: BEHIND,
              style: { top: index * HEAD, zIndex: index },
            },
        press: still
          ? null
          : () => {
              if (isFront) {
                setOpen((now) => (now === id ? null : id));
                return;
              }
              setOpen(null);
              setFront(id);
            },
      };
    },
    [behind, landed, open, pageId, pageNode, shown, still],
  );
  const value = useMemo(() => ({ slotOf }), [slotOf]);
  const style = {
    '--wallet-heads': `${behind.length * HEAD}px`,
  } as CSSProperties;
  const page = cn(open === null ? 'hidden' : 'mt-6 flex flex-col gap-3');
  return (
    <WalletContext value={value}>
      {/* One block: the page sits 24 under the wallet, whatever gap the
          column puts between its parts */}
      <div ref={measure}>
        <div
          className="relative pt-(--wallet-heads)"
          ref={consume}
          style={style}
        >
          {children}
        </div>
        {still ? null : (
          <div
            className={page}
            data-open-pass={open ?? undefined}
            id={pageId}
            ref={setPageNode}
          />
        )}
      </div>
    </WalletContext>
  );
}
