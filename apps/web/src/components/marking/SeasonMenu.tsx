'use client';

import { AnimatePresence } from 'motion/react';
import {
  type ChangeEvent,
  type KeyboardEvent,
  type ReactNode,
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';

import { appearFrom } from '@/components/motion/appear';
import { SURFACE } from '@/components/ui/dialog/dialogStyles';
import { checkGlyph, searchGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import AnchoredPopover from '@/components/ui/popover/AnchoredPopover';
import { clampLeft, fitVertically } from '@/components/ui/popover/place';
import cn from '@/lib/cn';
import type { SetState } from '@/lib/marking/history/chips';
import { PANEL_QUERY_ABOVE } from '@/lib/series/episodes/panelRows';

const MAX_HEIGHT = 260;
const GAP = 6;
const MENU_MOTION = appearFrom({ y: -4 });

const DOT: Readonly<Record<SetState, string>> = {
  '': 'bg-white/25',
  part: 'bg-white/60',
  w: 'bg-white',
};

export type SeasonMenuOption = Readonly<{
  label: string;
  seasonNumber: number;
  state?: SetState;
}>;

type Props = Readonly<{
  ariaLabel: string;
  onPick: (seasonNumber: number) => void;
  options: ReadonlyArray<SeasonMenuOption>;
  selected: number | null;
  trigger: (props: {
    controls: string | undefined;
    open: boolean;
    ref: React.RefObject<HTMLButtonElement | null>;
    toggle: () => void;
  }) => ReactNode;
}>;

/**
 * Scrollable top-layer season menu anchored to its trigger button: used by
 * `UpToTabs` and Welcome's Watched focus card once a series has more than 5
 * seasons, so 20–36 season shows stay one compact row instead of wrapping into
 * dozens of pills.
 */
export default function SeasonMenu({
  ariaLabel,
  onPick,
  options,
  selected,
  trigger,
}: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listboxId = useId();
  const hasSearch = options.length > PANEL_QUERY_ABOVE;

  const filtered = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) {
      return options;
    }
    return options.filter(
      (option) =>
        option.label.toLowerCase().includes(trimmed) ||
        String(option.seasonNumber).includes(trimmed),
    );
  }, [options, query]);

  const close = useCallback((refocus = false) => {
    setOpen(false);
    setQuery('');
    if (refocus) {
      triggerRef.current?.focus();
    }
  }, []);
  const dismiss = useCallback(() => close(false), [close]);
  const toggle = useCallback(() => {
    setOpen((value) => {
      if (value) {
        setQuery('');
      }
      return !value;
    });
  }, []);
  const onQueryChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setQuery(event.target.value);
  }, []);
  const anchor = useCallback(() => triggerRef.current, []);

  const place = useCallback((panel: HTMLDivElement, target: HTMLElement) => {
    const box = target.getBoundingClientRect();
    const width = panel.offsetWidth || 208;
    const natural = Math.min(panel.scrollHeight || MAX_HEIGHT, MAX_HEIGHT);
    const fit = fitVertically({
      anchorBottom: box.bottom,
      anchorTop: box.top,
      gap: GAP,
      natural,
      viewport: window.innerHeight,
    });
    const height = Math.min(fit.maxHeight ?? natural, MAX_HEIGHT);
    const left = clampLeft(box.left, width, window.innerWidth);
    const top =
      fit.side === 'below' ? box.bottom + GAP : box.top - GAP - height;
    panel.style.left = `${left}px`;
    panel.style.top = `${top}px`;
    panel.style.maxHeight = `${Math.max(120, height)}px`;
    return {
      x: Math.max(16, Math.min(width - 16, box.left + box.width / 2 - left)),
      y: fit.side === 'below' ? 0 : height,
    };
  }, []);

  const onShow = useCallback(
    (panel: HTMLDivElement) => {
      const active = panel.querySelector<HTMLButtonElement>(
        '[aria-selected="true"]',
      );
      active?.scrollIntoView?.({ block: 'nearest' });
      if (hasSearch) {
        panel.querySelector<HTMLInputElement>('input')?.focus();
        return;
      }
      (
        active ?? panel.querySelector<HTMLButtonElement>('[role="option"]')
      )?.focus();
    },
    [hasSearch],
  );

  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        close(true);
        return;
      }
      if (
        event.key === 'Enter' &&
        document.activeElement instanceof HTMLInputElement
      ) {
        const first = filtered[0];
        if (first) {
          event.preventDefault();
          onPick(first.seasonNumber);
          close(true);
        }
        return;
      }
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') {
        return;
      }
      const items = Array.from(
        event.currentTarget.querySelectorAll<HTMLButtonElement>(
          '[role="option"]',
        ),
      );
      if (items.length === 0) {
        return;
      }
      const current = items.indexOf(
        document.activeElement as HTMLButtonElement,
      );
      const step = event.key === 'ArrowDown' ? 1 : -1;
      const next =
        current < 0 ? 0 : (current + step + items.length) % items.length;
      event.preventDefault();
      items[next]?.focus();
    },
    [close, filtered, onPick],
  );

  const panelClass = cn(
    'fixed m-0 flex w-56 flex-col gap-1 overflow-hidden rounded-14 p-1.5 text-white shadow-[0_24px_48px_-12px_rgb(0_0_0/0.8),0_0_0_1px_rgb(255_255_255/0.1)]',
    SURFACE.dialog,
  );

  return (
    <>
      {trigger({
        controls: open ? listboxId : undefined,
        open,
        ref: triggerRef,
        toggle,
      })}
      <AnimatePresence>
        {open ? (
          <AnchoredPopover
            anchor={anchor}
            aria-label={ariaLabel}
            className={panelClass}
            key="season-menu"
            onDismiss={dismiss}
            onKeyDown={onKeyDown}
            onShow={onShow}
            place={place}
            {...MENU_MOTION}
          >
            {hasSearch ? (
              <label className="flex h-9 flex-none items-center gap-2 rounded-8 bg-white/6 px-2.5 text-white/55 focus-within:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.4)]">
                <Icon glyph={searchGlyph} size={14} />
                <input
                  aria-label="Go to season"
                  className="h-9 min-w-0 flex-1 bg-transparent text-body-sm text-white outline-hidden placeholder:text-white/50"
                  inputMode="numeric"
                  onChange={onQueryChange}
                  placeholder="Go to season"
                  type="text"
                  value={query}
                />
              </label>
            ) : null}
            <div
              aria-label={ariaLabel}
              className="flex min-h-0 flex-auto flex-col gap-0.5 overflow-x-hidden overflow-y-auto [scrollbar-width:thin]"
              id={listboxId}
              role="listbox"
            >
              {filtered.length > 0 ? (
                filtered.map((option) => {
                  const isSelected = option.seasonNumber === selected;
                  const choose = () => {
                    onPick(option.seasonNumber);
                    close(true);
                  };
                  const itemClass = cn(
                    'flex min-h-9 w-full flex-none cursor-pointer items-center justify-between gap-2 rounded-8 px-2.5 py-1.5 text-left text-body-sm font-medium transition-colors',
                    isSelected
                      ? 'bg-white/14 text-white'
                      : 'text-white/75 hover:bg-white/8 hover:text-white',
                  );
                  const dotClass =
                    option.state !== undefined
                      ? cn(
                          'block size-1.5 shrink-0 rounded-full',
                          DOT[option.state],
                        )
                      : null;
                  return (
                    <button
                      aria-selected={isSelected}
                      className={itemClass}
                      key={option.seasonNumber}
                      onClick={choose}
                      role="option"
                      type="button"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        {dotClass ? (
                          <i aria-hidden="true" className={dotClass} />
                        ) : null}
                        <span className="truncate">{option.label}</span>
                      </span>
                      {isSelected ? (
                        <Icon
                          className="shrink-0 text-white"
                          glyph={checkGlyph}
                          size={14}
                        />
                      ) : null}
                    </button>
                  );
                })
              ) : (
                <p className="px-2.5 py-4 text-center text-caption text-white/60">
                  No matching seasons
                </p>
              )}
            </div>
          </AnchoredPopover>
        ) : null}
      </AnimatePresence>
    </>
  );
}
