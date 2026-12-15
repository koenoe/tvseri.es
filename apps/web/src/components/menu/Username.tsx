'use client';

import { AnimatePresence } from 'motion/react';
import Link from 'next/link';
import {
  type KeyboardEvent,
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

import { useHeaderStore } from '@/components/header/HeaderStoreProvider';
import { HEADER_TEXT_LINK } from '@/components/header/headerIconButton';
import { SHEET_EASE } from '@/components/motion/ease';
import {
  seasonGlyph,
  settingsGlyph,
  userRoundGlyph,
} from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import AnchoredPopover from '@/components/ui/popover/AnchoredPopover';
import { clampLeft } from '@/components/ui/popover/place';
import { SIGNED_IN_ONLY, SIGNED_OUT_ONLY } from '@/components/ui/viewer/reveal';
import { browserStorage } from '@/lib/browserStorage';
import cn from '@/lib/cn';
import profilePath from '@/lib/routing/profilePath';
import { SETUP_HINT } from '@/lib/viewer/setupHintKey';
import { welcomePath } from '@/lib/welcome/link';
import { readSetupHint, subscribeToSetupHint } from '@/lib/welcome/setupHint';

import SignInLink from './SignInLink';
import useMenuUsername from './useMenuUsername';

/*
 * lowercase by CSS (the text and its accessible name stay as they
 * are), the header controls' hover and 44px target (`HEADER_TEXT_LINK`).
 */
const TEXT = cn(
  'text-body-sm font-medium text-white lowercase',
  HEADER_TEXT_LINK,
);
// the username truncates: 150px on phones, 200px on desktop, and shorter
// when the bar is narrower (min-w-0 lets it shrink in the header's row)
const NAME = 'min-w-0 truncate max-w-[150px] md:max-w-[200px]';

const SIGN_IN = cn('block', TEXT);
const HANDLE_WRAP = cn('hidden items-center gap-1.5', TEXT);
const HANDLE_TEXT = cn('before:content-(--viewer-handle)', NAME);
const PROFILE_TRIGGER = cn(
  'inline-flex min-w-0 cursor-pointer items-center gap-1.5',
  TEXT,
);
const SETUP_DOT = 'size-[7px] shrink-0 rounded-full bg-cyan';
const PREPAINT_DOT = cn('hidden [html[data-setup]_&]:inline-block', SETUP_DOT);

const POPOVER_GROW = {
  animate: {
    opacity: 1,
    scale: 1,
    transition: { duration: 0.16, ease: SHEET_EASE },
  },
  exit: { opacity: 0, transition: { duration: 0.12 } },
  initial: { opacity: 0, scale: 0.94 },
} as const;

const MENU_ITEM =
  'flex w-full items-center gap-3 rounded-10 px-3 py-2.5 text-left text-body-sm font-medium text-rk-text transition-colors hover:bg-(--rk-key-hover) focus-visible:bg-(--rk-key-hover) focus-visible:outline-none';

const signedOutOnly = { [SIGNED_OUT_ONLY]: '' };
const signedInOnly = { [SIGNED_IN_ONLY]: '' };

const noRawOnServer = (): string | null => null;
const readRawSetup = (): string | null => {
  try {
    return browserStorage()?.getItem(SETUP_HINT[0]) ?? null;
  } catch {
    return null;
  }
};

const POPOVER_GAP = 8;

/**
 * The header's username button (opening the white `remote-surface` account
 * popover with Finish setting up when open, Your profile, and Settings) or
 * Sign in. Both stay clickable while the main menu is open.
 *
 * The server never knows who is signed in (the header HTML is the same for
 * everyone), so until hydration this draws both and the root pre-paint
 * script picks one: Sign in as itself, or the username from
 * `--viewer-handle` (`lib/viewer/viewerHintsScript`), at the same place and width.
 */
export default function Username() {
  const username = useMenuUsername();
  const closeMenu = useHeaderStore((state) => state.closeMenu);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const [open, setOpen] = useState(false);

  // Subscribe to the raw storage string (primitive, cached by React's Object.is)
  const rawSetup = useSyncExternalStore(
    subscribeToSetupHint,
    readRawSetup,
    noRawOnServer,
  );
  const setup = useMemo(() => {
    if (!username || !rawSetup) {
      return null;
    }
    return readSetupHint({ getItem: () => rawSetup }, username);
  }, [rawSetup, username]);

  const dismiss = useCallback(() => setOpen(false), []);
  const toggle = useCallback(() => {
    closeMenu();
    setOpen((value) => !value);
  }, [closeMenu]);

  const anchor = useCallback(() => triggerRef.current, []);
  const place = useCallback((panel: HTMLDivElement, trigger: HTMLElement) => {
    const rect = trigger.getBoundingClientRect();
    const width = panel.offsetWidth;
    const viewport = document.documentElement.clientWidth;
    const left = clampLeft(rect.right - width, width, viewport);
    const top = Math.round(rect.bottom + POPOVER_GAP);
    panel.style.left = `${left}px`;
    panel.style.top = `${top}px`;
    return { x: Math.max(0, rect.right - left - 16), y: 0 };
  }, []);

  const focusPanel = useCallback((panel: HTMLDivElement) => {
    queueMicrotask(() => {
      const menu = panel.querySelector<HTMLElement>('[role="menu"]');
      menu?.focus({ preventScroll: true });
    });
  }, []);

  const handleMenuKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
        return;
      }
      if (event.key === 'Tab') {
        setOpen(false);
        return;
      }
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') {
        return;
      }
      event.preventDefault();
      const items = Array.from(
        event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]'),
      );
      if (items.length === 0) {
        return;
      }
      const current = items.indexOf(document.activeElement as HTMLElement);
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      const next =
        current < 0
          ? delta > 0
            ? 0
            : items.length - 1
          : (current + delta + items.length) % items.length;
      items[next]?.focus();
    },
    [],
  );

  if (username === undefined) {
    return (
      <span className="contents" data-viewer-pending="">
        <SignInLink className={SIGN_IN} {...signedOutOnly} />
        <span aria-hidden="true" className={HANDLE_WRAP} {...signedInOnly}>
          <span className={HANDLE_TEXT} />
          <span className={PREPAINT_DOT} />
        </span>
      </span>
    );
  }

  if (!username) {
    return <SignInLink className={SIGN_IN} onClick={closeMenu} />;
  }

  const profileHref = profilePath(username);
  const setupHref = setup
    ? welcomePath({
        next: typeof window === 'undefined' ? '/' : window.location.pathname,
        step: setup.next,
      })
    : null;

  return (
    <>
      <button
        aria-controls={open ? menuId : undefined}
        aria-expanded={open}
        aria-haspopup="menu"
        className={PROFILE_TRIGGER}
        onClick={toggle}
        ref={triggerRef}
        type="button"
      >
        <span className={NAME}>{username}</span>
        {setup ? (
          <span
            aria-hidden="true"
            className={SETUP_DOT}
            data-testid="setup-dot"
          />
        ) : null}
      </button>
      <AnimatePresence>
        {open ? (
          <AnchoredPopover
            {...POPOVER_GROW}
            anchor={anchor}
            key="account-popover"
            onDismiss={dismiss}
            onShow={focusPanel}
            place={place}
          >
            <div
              aria-label={username}
              className="remote-surface flex w-[240px] flex-col gap-0.5 rounded-16 p-2 outline-none"
              id={menuId}
              onKeyDown={handleMenuKeyDown}
              role="menu"
              tabIndex={-1}
            >
              {setup && setupHref ? (
                <Link
                  className={MENU_ITEM}
                  href={setupHref}
                  onClick={dismiss}
                  role="menuitem"
                >
                  <Icon
                    className="shrink-0 text-rk-w80"
                    glyph={seasonGlyph}
                    size={16}
                  />
                  <span className="min-w-0 flex-1 truncate">{setup.title}</span>
                  <span className="shrink-0 text-caption text-rk-w64 tabular-nums">
                    {setup.count}
                  </span>
                </Link>
              ) : null}
              <Link
                className={MENU_ITEM}
                href={profileHref}
                onClick={dismiss}
                role="menuitem"
              >
                <Icon
                  className="shrink-0 text-rk-w80"
                  glyph={userRoundGlyph}
                  size={16}
                />
                <span>Your profile</span>
              </Link>
              <Link
                className={MENU_ITEM}
                href="/settings"
                onClick={dismiss}
                role="menuitem"
              >
                <Icon
                  className="shrink-0 text-rk-w80"
                  glyph={settingsGlyph}
                  size={16}
                />
                <span>Settings</span>
              </Link>
            </div>
          </AnchoredPopover>
        ) : null}
      </AnimatePresence>
    </>
  );
}
