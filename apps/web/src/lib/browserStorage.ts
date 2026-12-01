/** The browser's `localStorage`, or null where even reaching it throws (private mode, blocked storage) */
export function browserStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
