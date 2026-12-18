type Keeps = (event: PopStateEvent) => boolean;

type NavWindow = Window & { __navKeepsBack?: Keeps };

/**
 * Asked at every `popstate`, before the router hears it (`NavigationTracker`):
 * a yes keeps it from the router and every other listener. For a Back the
 * page makes itself and has drawn already, as React draws all it's told
 * within a `popstate` in one go. Returns the undo.
 */
export default function keepOwnBacks(keeps: Keeps): () => void {
  const nav: NavWindow = window;
  nav.__navKeepsBack = keeps;
  return () => {
    if (nav.__navKeepsBack === keeps) {
      nav.__navKeepsBack = undefined;
    }
  };
}
