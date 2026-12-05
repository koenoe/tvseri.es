'use client';

import Link from 'next/link';
import { type MouseEvent, type ReactNode, useId } from 'react';

import Icon from '@/components/ui/icon/Icon';
import MarkSwap from '@/components/ui/icon/MarkSwap';
import type { Glyph, ToggleGlyph } from '@/components/ui/icon/types';
import cn from '@/lib/cn';

import PendingRing from './PendingRing';
import { useRemote } from './RemoteContext';
import { KEY_CHIP, SMALL_KEY, WIDE_KEY } from './styles';
import type { RemoteKey } from './types';

type Props = RemoteKey &
  Readonly<{
    /** A toggle (`menuitemcheckbox`): latched when true, its icon filled at full ink. */
    checked?: boolean;
    /** Stay open after a press (the list toggles). */
    keepOpen?: boolean;
    /**
     * An action key with a latched look (Q, Watching again): the fill and
     * filled icon of a latched toggle, but a plain `menuitem` named by its
     * label and described by its line, as its flipped label is the action
     * and a checked state would contradict it
     */
    latched?: boolean;
    /** Waiting for the server: the ring replaces the icon; not runnable again. */
    pending?: boolean;
    /**
     * `small`: one of two or three in a row, its reason kept at two lines
     * (S and Q in This series); `wide`: a key alone in its row, growing
     * with its reason (B)
     */
    shape?: 'small' | 'wide';
  }>;

/** The key's icon: the pending ring while it waits, else its glyph, filled while latched */
function KeyIcon({
  checked,
  icon,
  pending,
}: Readonly<{
  checked?: boolean;
  icon: Glyph | ToggleGlyph;
  pending: boolean;
}>) {
  const latched = icon.filled !== undefined && checked === true;
  const key = pending ? 'pending' : latched ? 'on' : 'off';
  return (
    <MarkSwap swapKey={key}>
      {pending ? (
        <PendingRing />
      ) : icon.filled ? (
        <Icon active={checked} glyph={icon} size={20} />
      ) : (
        <Icon glyph={icon} size={20} />
      )}
    </MarkSwap>
  );
}

/** 12/16, the meta step */
const META = 'text-balance text-caption leading-4 text-rk-meta';
/**
 * A small key's reason: two lines kept whatever it says ("Checking…" while
 * the prefs load), clamped at two, so a row of them stays even and still
 */
const SMALL_META = cn(META, 'line-clamp-2 min-h-8');

function KeyBody({
  checked,
  chip,
  icon,
  ids,
  label,
  meta,
  pending,
  shape,
}: Readonly<{
  checked?: boolean;
  chip: ReactNode;
  icon: Glyph | ToggleGlyph;
  /** The label's and the line's ids, when the key is named by them */
  ids?: Readonly<{ label: string; meta: string }>;
  label: string;
  meta?: string;
  pending: boolean;
  shape: 'small' | 'wide';
}>) {
  return (
    <>
      <span className="text-rk-w80 in-aria-checked:text-rk-text in-data-latched:text-rk-text in-aria-disabled:text-rk-w40">
        <KeyIcon checked={checked} icon={icon} pending={pending} />
      </span>
      {/* 12/16 like the meta: the caption's 20px line spaces a wrapped label
          ("Edit watch history") wider than it reads */}
      <span
        className="text-balance text-caption leading-4 font-medium"
        id={ids?.label}
      >
        {label}
      </span>
      {meta ? (
        <span className={shape === 'small' ? SMALL_META : META} id={ids?.meta}>
          {meta}
        </span>
      ) : null}
      {chip}
    </>
  );
}

/**
 * A small key: icon, label up to two lines, an optional
 * reason under it, the letter chip. A link (`href`, `external` for a new tab)
 * or a button (`onSelect`); it closes the Remote unless `keepOpen`.
 */
export default function KeyButton({
  checked,
  disabled = false,
  external,
  href,
  icon,
  keepOpen = false,
  label,
  latched,
  letter,
  meta,
  onSelect,
  pending = false,
  shape = 'small',
}: Props) {
  const { close, layout } = useRemote();
  const id = useId();
  const isToggle = checked !== undefined;
  const named = latched !== undefined;
  const ids = named ? { label: `${id}-label`, meta: `${id}-meta` } : undefined;
  const classes = cn(
    shape === 'wide' ? WIDE_KEY : SMALL_KEY,
    disabled && 'cursor-default',
  );
  const chip =
    layout === 'popover' ? (
      <span aria-hidden className={KEY_CHIP}>
        {letter}
      </span>
    ) : null;
  const common = {
    'aria-checked': isToggle ? checked : undefined,
    'aria-describedby': meta ? ids?.meta : undefined,
    'aria-disabled': disabled || undefined,
    'aria-keyshortcuts': letter,
    'aria-labelledby': ids?.label,
    className: classes,
    'data-latched': latched || undefined,
    'data-remote-key': '',
    role: isToggle ? 'menuitemcheckbox' : 'menuitem',
    tabIndex: -1,
  } as const;
  const body = (
    <KeyBody
      checked={checked ?? latched}
      chip={chip}
      icon={icon}
      ids={ids}
      label={label}
      meta={meta}
      pending={pending}
      shape={shape}
    />
  );

  if (href !== undefined && !onSelect) {
    const follow = (event: MouseEvent) => {
      if (disabled) {
        event.preventDefault();
        return;
      }
      close(false);
    };
    return external ? (
      <a
        {...common}
        href={href}
        onClick={follow}
        rel="noopener"
        target="_blank"
      >
        {body}
      </a>
    ) : (
      <Link {...common} href={href} onClick={follow}>
        {body}
      </Link>
    );
  }

  const run = () => {
    if (disabled || pending) {
      return;
    }
    if (!keepOpen) {
      close(true);
    }
    onSelect?.();
  };
  const busy = pending || undefined;

  return (
    <button {...common} aria-busy={busy} onClick={run} type="button">
      {body}
    </button>
  );
}
