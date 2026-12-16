'use client';

import { useEffect, useRef, useState } from 'react';

import cn from '@/lib/cn';

import { WIRE_DOT, WIRE_DOTS } from './setupStage';

const BASE_DOT = cn(
  WIRE_DOT,
  'bg-cyan motion-reduce:animate-none motion-reduce:opacity-70',
);
const DELAYS = [
  'animate-[setup-wire-pulse_1.4s_ease-in-out_infinite]',
  'animate-[setup-wire-pulse_1.4s_ease-in-out_220ms_infinite]',
  'animate-[setup-wire-pulse_1.4s_ease-in-out_440ms_infinite]',
] as const;

/**
 * Three pulsing sync-wire dots for the History stage in Finish setting up.
 * Pauses the infinite keyframe loop whenever the card scrolls out of view.
 */
export default function SetupWireDots() {
  const ref = useRef<HTMLSpanElement>(null);
  const [inView, setInView] = useState(true);

  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setInView(entry.isIntersecting);
        }
      },
      { threshold: 0 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const paused = inView ? undefined : '[animation-play-state:paused]';

  return (
    <span className={WIRE_DOTS} ref={ref}>
      {DELAYS.map((animation) => {
        const dotClass = cn(BASE_DOT, animation, paused);
        return <span className={dotClass} key={animation} />;
      })}
    </span>
  );
}
