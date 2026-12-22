/**
 * Plex's card in words, the web's and the native app's: its group's note,
 * the URL field, the options and the account's actions with their toasts
 */
export const PLEX_WORDS = {
  /** The live activity's overline: Plex scrobbles, a sync only knows it was watched */
  activityHeading: 'Last scrobble',
  create: {
    label: 'Create my Plex URL',
    toast:
      'Created your webhook URL: paste it into Plex. It works within a minute.',
  },
  disconnect: {
    confirm: 'Disconnect Plex',
    label: 'Disconnect',
    message: 'Plex stops marking episodes here. What’s already marked stays.',
    toast: 'Plex disconnected: the URL no longer works',
  },
  /** The status under the pass's name; `on` ends with its moment */
  head: {
    broken: 'URL not working',
    none: 'Not connected',
    on: 'Last play ',
    paused: 'Paused',
    wait: 'Waiting for the first scrobble',
  },
  newUrl: {
    confirm: 'Create a new URL',
    label: 'New URL',
    message:
      'Your current URL stops working straight away. You’ll paste the new one into Plex.',
    toast: 'New URL created: paste it into Plex. It works within a minute.',
  },
  /** The Media server group's heading note */
  note: 'Needs Plex Pass',
  pause: {
    line: 'While paused, plays aren’t marked. Handy when someone else watches on your account.',
    paused: 'Scrobbling paused',
    resumed: 'Scrobbling resumed',
    title: 'Pause scrobbling',
    undo: 'Undo',
  },
  /** On the opened pass while paused */
  resume: { button: 'Resume', line: 'Plays aren’t marked for now.' },
  url: {
    copied: 'Copied your Plex webhook URL',
    copy: 'Copy',
    copyFailed: 'Couldn’t copy your Plex URL. Try again.',
    hide: 'Hide',
    loadFailed: 'Couldn’t load your Plex URL. Try again.',
    show: 'Show',
    /** The URL's heading on the pass */
    title: 'Your URL',
  },
  who: {
    everyone: 'Everyone',
    onlyYou: 'Only you',
    title: 'Whose plays count',
  },
} as const;

/** "Only Robin": the account a scrobble named; "Only you" before any did */
export const onlyLabel = (account: Readonly<{ title: string }> | null) =>
  account ? `Only ${account.title}` : PLEX_WORDS.who.onlyYou;
