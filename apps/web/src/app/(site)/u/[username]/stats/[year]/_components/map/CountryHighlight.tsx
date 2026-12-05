'use client';

import { type PointerEvent, type ReactNode, useRef } from 'react';

const countryOf = (event: Readonly<{ target: EventTarget }>) =>
  event.target instanceof Element
    ? (event.target.closest('[data-country]')?.getAttribute('data-country') ??
      null)
    : null;

/**
 * Pointing at a country (its dots or its row) marks every element of that
 * country `data-active`, and each draws it its own way. The server draws both;
 * this only flips one attribute, so nothing moves or re-renders. Pointer only:
 * the rows are plain list items (no tab stops), and their text already says
 * what the highlight shows.
 */
export default function CountryHighlight({
  children,
  className,
}: Readonly<{ children: ReactNode; className: string }>) {
  const root = useRef<HTMLDivElement>(null);
  const active = useRef<string | null>(null);

  const highlight = (code: string | null) => {
    const node = root.current;
    if (!node || active.current === code) {
      return;
    }
    active.current = code;
    for (const element of node.querySelectorAll('[data-active]')) {
      element.removeAttribute('data-active');
    }
    if (code) {
      const selector = `[data-country="${CSS.escape(code)}"]`;
      for (const element of node.querySelectorAll(selector)) {
        element.setAttribute('data-active', '');
      }
    }
  };
  const onPointer = (event: PointerEvent<HTMLDivElement>) =>
    highlight(countryOf(event));
  const clear = () => highlight(null);

  return (
    <div
      className={className}
      onPointerLeave={clear}
      onPointerOver={onPointer}
      ref={root}
    >
      {children}
    </div>
  );
}
