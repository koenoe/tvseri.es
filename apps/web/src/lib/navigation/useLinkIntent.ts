'use client';

import { useState } from 'react';

import { motionWelcome } from '@/lib/media/motionWelcome';

import useHoverIntent from './useHoverIntent';

/** Pages whose intent was acted on this session (each costs a server render) */
const acted = new Set<string>();

/**
 * Is this the first intent on this page this session? Takes it. One set for
 * every link (tiles, Continue watching, search, the Stats link): a page is
 * prefetched and warmed once, whichever link the viewer points at; later
 * clicks find it in Next's router cache.
 */
export function claimIntent(href: string): boolean {
  if (acted.has(href)) {
    return false;
  }
  acted.add(href);
  return true;
}

/** For tests: a fresh session */
export function resetIntents() {
  acted.clear();
}

type Options = Readonly<{
  /** false: the link never asks for more than Next's default */
  enabled?: boolean;
  /** The place's own warm-up, once per page per session */
  onIntent?: () => void;
}>;

/**
 * Whether the viewer is about to follow this link (`useHoverIntent`: a fine
 * pointer resting on it, or keyboard focus; a press is not intent, as a tap
 * or click costs the page's one render, as any link's does).
 *
 * Intent is for the href it was shown on, and holds while the pointer or
 * focus stays: a link whose href changes under it (a carousel's slide, a
 * card kept per show) needs new intent, and one left behind drops back.
 * Next re-runs a visible `prefetch={true}` link's prefetch on every
 * `router.refresh()` and once its entry is stale, so only the link being
 * pointed at may keep it; what it fetched stays in the router cache for
 * the click. Each page acts once per session (`claimIntent`). Intent also
 * ends when Next hides the page after the click (a hidden `<Activity>`
 * keeps state but no leave or blur comes).
 *
 * `motion` is read at a press or intent, for a view transition the
 * navigation may name (none on a slow device or with reduced motion).
 */
export default function useLinkIntent(
  href: string,
  { enabled = true, onIntent }: Options = {},
) {
  const [state, setState] = useState<
    Readonly<{ href: string | null; motion: boolean }>
  >({ href: null, motion: false });
  const handlers = useHoverIntent({
    enabled,
    onDrop: () =>
      setState((was) => (was.href === null ? was : { ...was, href: null })),
    onIntent: () => {
      if (!claimIntent(href)) {
        return;
      }
      onIntent?.();
      setState({ href, motion: motionWelcome() });
    },
    onPress: () => setState((was) => ({ ...was, motion: motionWelcome() })),
    resetKey: href,
  });
  return {
    handlers,
    intent: state.href === href,
    motion: state.motion,
  } as const;
}
