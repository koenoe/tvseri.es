import type { AppBrand } from '@/lib/connections/services';

/**
 * The id of an app's own button (a pass's head, an unlinked service's
 * row): where focus goes when the app's content leaves (Cancel,
 * Disconnect, a link landing)
 */
export const appToggleId = (app: AppBrand) => `${app}-toggle`;

/** The id of the control owed focus when it is drawn anew */
let owed: string | null = null;

/**
 * Focus left with the control pressed, and the one that takes over is
 * about to be drawn anew elsewhere (WCAG 2.4.3): a link landing moves a
 * row into the wallet, Disconnect moves a pass back to the rows, Plex's
 * pause switch moves between its face and its page. The new control, by
 * its id, takes it (`takeOwedFocus`). Owed only when it is known to come
 */
export const oweFocus = (id: string) => {
  owed = id;
};

export const oweAppFocus = (app: AppBrand) => oweFocus(appToggleId(app));

/**
 * A ref for a control focus may be owed to: it takes it only while focus
 * is still nowhere (the viewer hasn't moved on), and only once
 */
export const takeOwedFocus = (node: HTMLElement | null) => {
  if (!node || owed === null || node.id !== owed) {
    return;
  }
  // A pass's face is drawn twice beside the list: the one shown takes it
  if (node.closest('[inert]') || node.checkVisibility?.() === false) {
    return;
  }
  const active = document.activeElement;
  if (active === null || active === document.body) {
    node.focus();
  }
  if (node.tabIndex >= 0) {
    owed = null;
    return;
  }
  // A row that can't be pressed, or not yet: the button that takes its place
  // takes over, if focus is still on it then. Nothing drawn later does
  return () => {
    if (document.activeElement === node) {
      queueMicrotask(() => {
        owed = null;
      });
    } else {
      owed = null;
    }
  };
};
