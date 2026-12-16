import { useEffect, useState } from 'react';

import { SIGN_IN_STILLS } from '@/components/ui/error/signInStills';
import type { ErrorStill, PendingStill } from '@/components/ui/error/stills';
import nextScene from '@/lib/signIn/nextScene';

/** The scene this tab drew last; a tab of its own starts afresh */
const LAST_SCENE_KEY = 'tvseries:sign-in-scene';

/** Until a scene is drawn: the most neutral of the scenes' own grounds */
const PENDING: PendingStill = { ground: '#161618' };

const IDS = SIGN_IN_STILLS.map((still) => still.id);

function readLast(): string | null {
  try {
    return window.sessionStorage.getItem(LAST_SCENE_KEY);
  } catch {
    return null;
  }
}

function writeLast(id: string): void {
  try {
    window.sessionStorage.setItem(LAST_SCENE_KEY, id);
  } catch {
    // storage blocked: the next visit may repeat this scene, nothing more
  }
}

function drawStill(): ErrorStill | undefined {
  const id = nextScene(IDS, readLast(), Math.random);
  if (id) {
    writeLast(id);
  }
  return SIGN_IN_STILLS.find((still) => still.id === id);
}

/**
 * One rotating sign-in scene per visit (per mount), never the one this tab
 * drew last. Drawn after hydration: the server can't know the tab's last
 * scene, and the page stays static. Until then, the ground alone, so the
 * still fades in once rather than swapping.
 */
export default function useSignInStill(): ErrorStill | PendingStill {
  const [still, setStill] = useState<ErrorStill>();
  useEffect(() => {
    setStill(drawStill());
  }, []);
  return still ?? PENDING;
}
