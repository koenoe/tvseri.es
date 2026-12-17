/** Connected apps' lede, under its title: the web's page and the app's */
export const CONNECTIONS_LEDE =
  'Your streaming services and media server mark episodes watched here.';

/** Connected apps' group headings, in Settings and the welcome alike */
export const CONNECTIONS_COPY = {
  groups: {
    mediaServer: 'Media server',
    streaming: 'Streaming services',
  },
} as const;

/**
 * Why Netflix is first and HBO Max last: Settings' cards' order, said once.
 * An export of its own, so the welcome's bundle (which has no hint) leaves it out.
 */
export const ORDER_HINT_COPY = {
  lead: 'Problems first, then in the order of your',
  /** Linked to Streaming services, where the member orders them */
  link: 'streaming services',
} as const;
