// After a link the site asked for, the popup closes itself, so the member is
// back on the card, which shows the link land. Anything the member does in
// it first (a move, a press, a key, focus moving) keeps it open, so it never
// closes under them mid-read.

export const CLOSE_AFTER_MS = 1500;

const STAY = ['pointermove', 'pointerdown', 'keydown', 'focusin'];

/** Closes `win` soon; returns the call-off */
export const closeSoon = (win) => {
  const { document } = win;
  const stay = () => {
    win.clearTimeout(timer);
    for (const type of STAY) {
      document.removeEventListener(type, stay, true);
    }
  };
  const timer = win.setTimeout(() => {
    stay();
    win.close();
  }, CLOSE_AFTER_MS);
  for (const type of STAY) {
    document.addEventListener(type, stay, true);
  }
  return stay;
};
