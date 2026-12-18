import {
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  useCallback,
} from 'react';

import { chevronRightGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import cn from '@/lib/cn';
import { connectedAppHref } from '@/lib/connections/connectedAppHref';
import type { AppBrand } from '@/lib/connections/services';
import { isPlainClick } from '@/lib/navigation/isPlainClick';
import { appToggleId, takeOwedFocus } from '../appToggleId';
import { useIsOpen, type WalletSlot } from './WalletContext';

/** The whole pass opens it (and puts it back): a link, so a new tab works */
export type PassLink = Readonly<{
  app: AppBrand;
  href: string;
  /** Where focus goes when the pass's own content leaves (`appToggleId`) */
  id: string;
  onPress: () => void;
  /** A press is likely: its page is drawn ahead of it */
  prepare: () => void;
}>;

/** Null where passes don't open (the welcome, one not in the stack yet) */
export const passLinkOf = (
  slot: WalletSlot | null,
  id: AppBrand,
): PassLink | null =>
  slot?.press
    ? {
        app: id,
        href: connectedAppHref(id),
        id: appToggleId(id),
        onPress: slot.press,
        prepare: slot.prepare,
      }
    : null;

/** Covers the pass (its `::after`); what can be pressed on it sits above */
const LINK =
  'block truncate text-title-3 text-white outline-none after:absolute after:inset-0';

function HeadLink({ link, name }: Readonly<{ link: PassLink; name: string }>) {
  const { app, href, id, onPress, prepare } = link;
  const expanded = useIsOpen(app);
  const press = useCallback(
    (event: MouseEvent) => {
      if (isPlainClick(event)) {
        event.preventDefault();
        onPress();
      }
    },
    [onPress],
  );
  const near = useCallback(
    (event: PointerEvent) => {
      if (event.pointerType === 'mouse' || event.type === 'pointerdown') {
        prepare();
      }
    },
    [prepare],
  );
  return (
    <a
      aria-expanded={expanded}
      className={LINK}
      draggable={false}
      href={href}
      id={id}
      onClick={press}
      onFocus={prepare}
      onPointerDown={near}
      onPointerEnter={near}
      // A link landing from a row draws this head anew: focus owed to it
      // comes here
      ref={takeOwedFocus}
    >
      {name}
    </a>
  );
}

/** Which way the pass goes, from 1280 */
function Chevron({ app }: Readonly<{ app: AppBrand }>) {
  const open = useIsOpen(app);
  const chevron = cn(
    'ml-2 flex-none text-white/60 transition-[rotate] duration-240 max-xl:hidden',
    open && 'rotate-180',
  );
  return <Icon className={chevron} glyph={chevronRightGlyph} size={16} />;
}

/**
 * The pass's head, 72 tall, the same at rest, moving and opened: the logo,
 * the name with the status under it, and a button only where it needs the
 * member (Connect again, Review), which leaves as the pass opens. From 1280
 * the list's chevron says which way its pass goes.
 */
export default function PassHead({
  action = null,
  link = null,
  name,
  status,
  tile,
}: Readonly<{
  action?: ReactNode;
  /** Null where the pass opens nothing (the welcome, the panel's own) */
  link?: PassLink | null;
  name: string;
  status: ReactNode;
  tile: ReactNode;
}>) {
  return (
    <div className="grid h-18 grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-x-4 rounded-t-[22px] px-4 has-[a:focus-visible:not([data-quiet-focus])]:outline-2 has-[a:focus-visible:not([data-quiet-focus])]:-outline-offset-2 has-[a:focus-visible:not([data-quiet-focus])]:outline-white">
      {tile}
      <div className="min-w-0">
        {link ? (
          <h3>
            <HeadLink link={link} name={name} />
          </h3>
        ) : (
          <h3
            className="truncate text-title-3 text-white outline-none"
            data-pass-name=""
            tabIndex={-1}
          >
            {name}
          </h3>
        )}
        {status}
      </div>
      <span className="flex items-center">
        {action ? (
          <span className="relative z-1" data-head-action="">
            {action}
          </span>
        ) : null}
        {link ? <Chevron app={link.app} /> : null}
      </span>
    </div>
  );
}
