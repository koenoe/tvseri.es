/**
 * `read`'s answer, or `fallback` when it fails or takes longer than `ms`:
 * the shared rows' wait for a viewer's read, far under the read's own
 * timeout, so a slow read never holds a row behind its placeholder
 */
export const within = <T>(
  read: Promise<T>,
  ms: number,
  fallback: T,
): Promise<T> =>
  new Promise((resolve) => {
    const timer = setTimeout(() => resolve(fallback), ms);
    read.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      () => {
        clearTimeout(timer);
        resolve(fallback);
      },
    );
  });
