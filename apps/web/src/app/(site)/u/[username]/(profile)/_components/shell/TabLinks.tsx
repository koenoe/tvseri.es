'use client';

import Link from 'next/link';
import { useSelectedLayoutSegment } from 'next/navigation';
import { Fragment, type MouseEvent, useRef } from 'react';

import { useLinkGlide } from '@/components/motion/fillGlide';
import type { GlideBox } from '@/components/motion/glide';
import Icon from '@/components/ui/icon/Icon';
import cn from '@/lib/cn';
import { PHONE } from '@/lib/media/breakpoints';
import useMediaQuery from '@/lib/media/useMediaQuery';
import useHydratedKey from '@/lib/navigation/useHydratedKey';
import profilePath from '@/lib/routing/profilePath';

import { iconBoxes, slideIcons } from './tabSlide';
import { PROFILE_TABS, TAB, tabParts } from './tabs';

const NO_BOXES: ReadonlyMap<Element, GlideBox> = new Map();

/**
 * The tabs; the active one follows the URL (a soft navigation keeps the
 * layout, so only this island re-renders). Every profile shows all six:
 * an empty page says how it fills. A tab opens at the top of the page, as
 * every new page does (`NavigationTracker`). On a phone the other tabs are
 * icons: each keeps its name (visually hidden) and, once hydrated, a
 * tooltip.
 */
export default function TabLinks({
  statsHref,
  username,
}: Readonly<{
  statsHref: string;
  username: string;
}>) {
  const selected = useSelectedLayoutSegment();
  // The overview is the layout's own page (null, or `__PAGE__` in some versions)
  const segment = !selected || selected.startsWith('__') ? '' : selected;
  const phone = useMediaQuery(PHONE);
  const hydrated = useHydratedKey();
  // finds the row the tabs sit in
  const marker = useRef<HTMLSpanElement>(null);
  const row = () => marker.current?.parentElement;
  // the icons' places at a press, before the row reflows (phone)
  const pressedIcons = useRef(NO_BOXES);
  // the highlight glides from the tab that was open to the one pressed;
  // the icons move with it as the open tab widens and the old one closes
  const onGlide = (group: HTMLElement, timing: KeyframeAnimationOptions) => {
    slideIcons(group, pressedIcons.current, timing);
    pressedIcons.current = NO_BOXES;
  };
  const onGlidePress = useLinkGlide(row, segment, onGlide);
  const onPress = (event: MouseEvent<HTMLAnchorElement>) => {
    const group = row();
    pressedIcons.current = group ? iconBoxes(group) : NO_BOXES;
    onGlidePress(event);
  };
  return (
    <Fragment key={hydrated}>
      {PROFILE_TABS.map((tab) => {
        const active = tab.segment === segment;
        const parts = tabParts(active);
        const href =
          tab.segment === 'stats'
            ? statsHref
            : profilePath(username, tab.segment);
        const className = cn(
          TAB,
          parts.tab,
          active
            ? 'text-white before:bg-white/15'
            : 'text-white/60 hover:bg-white/8 hover:text-white',
        );
        const title = phone && !active ? tab.label : undefined;
        return (
          <Link
            aria-current={active ? 'page' : undefined}
            className={className}
            href={href}
            key={tab.label}
            onClick={onPress}
            title={title}
          >
            <Icon className={parts.icon} glyph={tab.glyph} size={16} />
            <span className={parts.label}>{tab.label}</span>
          </Link>
        );
      })}
      <span hidden ref={marker} />
    </Fragment>
  );
}
