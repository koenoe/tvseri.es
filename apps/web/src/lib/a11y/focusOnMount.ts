/** The nodes a focus-on-mount ref has seen attach */
const attached = new WeakSet<HTMLElement>();

/**
 * Whether this is `node`'s first attach, for a callback ref that takes
 * focus as its node mounts. Next keeps a visited route in <Activity>,
 * which keeps its nodes and attaches their refs again when the route is
 * shown again: that is a return, not a mount, and focus (and the page's
 * scroll) stays where the viewer has it.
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
 * control that was pressed has gone (Cancel in a confirm that replaced its
 * trigger, a code's Cancel after Connect), once per node. Module constants:
 * a ref made in render would attach again on every render.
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
 * or the page, for the length of the fold), or that names what just
 * replaced the press (an error page's title, Account deleted).
 */
export const focusOnMountInPlace = (node: HTMLElement | null) => {
  focusOnce(node, { preventScroll: true });
};
