const attached = new WeakSet<HTMLElement>();

/**
 * Next keeps a visited route in <Activity>, which keeps its nodes and attaches
 * their refs again when the route is shown again: that is a return, not a
 * mount, and focus (and the page's scroll) stays where the viewer has it.
 */
export const firstAttach = (node: HTMLElement | null): node is HTMLElement => {
  if (!node || attached.has(node)) {
    return false;
  }
  attached.add(node);
  return true;
};

const focusOnce = (node: HTMLElement | null, options?: FocusOptions) => {
  if (firstAttach(node)) {
    node.focus(options);
  }
};

/**
 * Callback refs for a control that takes focus as it mounts, where the
 * control that was pressed has gone (a code's Cancel after Connect), once per
 * node. Module constants: a ref made in render would attach again on every
 * render.
 *
 * @example
 * <Button ref={focusOnMount}>Cancel</Button>
 */
export const focusOnMount = (node: HTMLElement | null) => {
  focusOnce(node);
};

/**
 * The same without scrolling, for a control that mounts inside a part still
 * folding open from 0 tall (a scroll then would shift the fold's content,
 * or the page, for the length of the fold), that brings its part into view
 * itself (a confirm), or that names what just replaced the press (an error
 * page's title, Account deleted).
 */
export const focusOnMountInPlace = (node: HTMLElement | null) => {
  focusOnce(node, { preventScroll: true });
};

/**
 * The same, only where focus was lost: the control that held it left with
 * what this replaced (a code that ran out, a link the extension refused).
 * Focus elsewhere on the page stays where the viewer has it.
 */
export const focusOnMountIfLost = (node: HTMLElement | null) => {
  const active = document.activeElement;
  if (firstAttach(node) && (active === null || active === document.body)) {
    node.focus();
  }
};
