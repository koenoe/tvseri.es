/** A page that puts the scroll somewhere itself (an opened pass) says so */
export const HEADER_RESET = 'tvseries:header-reset';

/**
 * The header starts over, as after a navigation: the bar at the page's top,
 * the scroll as it stands its new baseline. Without it a scroll of ours
 * reads as the viewer scrolling up, and the pill comes down.
 */
export const resetHeader = () => window.dispatchEvent(new Event(HEADER_RESET));
