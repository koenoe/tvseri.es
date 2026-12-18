'use client';

import type { RefObject } from 'react';

import { appToggleId } from '@/components/connections/appToggleId';
import { useConnectedService } from '@/components/connections/ServiceContext';
import {
  focusTargetAfter,
  type ReviewItem,
} from '@/lib/connections/review/serviceReview';

const controlOf = (section: HTMLElement, key: string) =>
  Array.from(section.querySelectorAll<HTMLElement>('[data-problem-key]'))
    .find((frame) => frame.dataset.problemKey === key)
    ?.querySelector<HTMLElement>('button') ?? null;

/**
 * Where focus goes as To review's lines come and go: from one that leaves to
 * the next, else the heading, else the pass's head; after a Skip all, to the
 * heading or the head.
 */
export default function useReviewFocus({
  heading,
  order,
  overflow,
  remaining,
  section,
}: Readonly<{
  heading: RefObject<HTMLElement | null>;
  order: ReadonlyArray<ReviewItem>;
  overflow: number;
  /** The entries left, shown or not */
  remaining: number;
  section: RefObject<HTMLElement | null>;
}>) {
  const { id } = useConnectedService();
  /** Once this many entries close */
  const leaveAfter = (closed: number) => {
    if (remaining > closed || overflow > 0) {
      heading.current?.focus();
    } else {
      document.getElementById(appToggleId(id))?.focus();
    }
  };
  /** Before the item leaves, while its neighbours are still drawn */
  const leave = (item: ReviewItem) => {
    const keys = order.map(({ key }) => key);
    const target = focusTargetAfter(keys, item.key);
    const next =
      target && section.current ? controlOf(section.current, target) : null;
    if (next) {
      next.focus();
    } else {
      leaveAfter(item.indexes.length);
    }
  };
  /** To a line just drawn, the page staying where it is */
  const goTo = (key: string | undefined) => {
    if (key && section.current) {
      controlOf(section.current, key)?.focus({ preventScroll: true });
    }
  };
  return { goTo, leave, leaveAfter };
}
