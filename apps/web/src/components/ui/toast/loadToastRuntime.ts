import { createLoader } from '@/lib/lazy/createLoader';

type ToastRuntime = typeof import('./toastRuntime');

const waiting = new Set<(runtime: ToastRuntime) => void>();

/**
 * Sonner and the card (`toastRuntime.ts`), about 10 KB compressed that every
 * page carried in its first load: in on idle after the page loads (the
 * Toaster asks), or with the first toast if that comes first.
 */
const runtime = createLoader(() =>
  import('./toastRuntime').then((loaded) => {
    for (const listener of waiting) {
      listener(loaded);
    }
    waiting.clear();
    return loaded;
  }),
);

export const getToastRuntime = runtime.get;

export const preloadToastRuntime = runtime.preload;

/**
 * Runs `use` with the toast's code: at once when it is in, else once it
 * loads. Calls made meanwhile run in the order they were made (one shared
 * promise). A load that fails (offline, an old chunk after a deploy) drops
 * them and calls `failed`; the next call tries again.
 */
export function withToastRuntime(
  use: (runtime: ToastRuntime) => void,
  failed?: () => void,
): void {
  const loaded = runtime.get();
  if (loaded) {
    use(loaded);
    return;
  }
  runtime.load().then(use, () => failed?.());
}

/** Calls `listener` once the code is in (whoever loaded it), without loading it */
export function onToastRuntime(
  listener: (runtime: ToastRuntime) => void,
): () => void {
  waiting.add(listener);
  return () => {
    waiting.delete(listener);
  };
}
