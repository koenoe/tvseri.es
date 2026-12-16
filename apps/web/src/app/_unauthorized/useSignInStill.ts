import { useEffect, useState } from 'react';

import type { ErrorStill, PendingStill } from '@/components/ui/error/stills';
import nextScene from '@/lib/signIn/nextScene';

/** The scene this tab drew last; a tab of its own starts afresh */
const LAST_SCENE_KEY = 'tvseries:sign-in-scene';

/** Until a scene is drawn: the most neutral of the scenes' own grounds */
const PENDING: PendingStill = { ground: '#161618' };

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

function drawStill(stills: ReadonlyArray<ErrorStill>): ErrorStill | undefined {
  const ids = stills.map((still) => still.id);
  const id = nextScene(ids, readLast(), Math.random);
  if (id) {
    writeLast(id);
  }
  return stills.find((still) => still.id === id);
}

/**
 * Resolves once the still's file is loaded and decoded, so its fade starts
 * on a picture that is there. A file that fails (offline) resolves too: the
 * credit still lands, on the ground.
 */
function pictureReady(still: ErrorStill): Promise<void> {
  const image = new window.Image();
  image.src = still.image.src;
  return image.decode().catch(() => undefined);
}

/**
 * One rotating sign-in scene per visit (per mount), never the one this tab
 * drew last. Drawn after hydration: the server can't know the tab's last
 * scene, and the page stays static. The scenes load only then, so they
 * weigh nothing on the pages that never show a 401 (its boundary is in
 * every page's first load), and land once their picture has decoded.
 * Until then, the ground alone.
 */
export default function useSignInStill(): ErrorStill | PendingStill {
  const [still, setStill] = useState<ErrorStill>();
  useEffect(() => {
    let live = true;
    import('@/components/ui/error/signInStills')
      .then(async ({ SIGN_IN_STILLS }) => {
        const drawn = live ? drawStill(SIGN_IN_STILLS) : undefined;
        if (!drawn) {
          return;
        }
        await pictureReady(drawn);
        if (live) {
          setStill(drawn);
        }
      })
      .catch(() => {
        // the chunk didn't load: the ground stays, the words and buttons work
      });
    return () => {
      live = false;
    };
  }, []);
  return still ?? PENDING;
}
