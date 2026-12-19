/**
 * Offline. The web draws its CSS test card (a still couldn't load); the app
 * bundles `stills` and shows one, each with the line that fits its picture.
 */
export const OFFLINE_SCENE = {
  /** The app's body: `{page}` is what needs it (“Home”, “This series”). */
  appBody:
    '{page} needs a connection. It loads by itself once you’re back online.',
  body: 'No connection right now. Pages you opened before may still work, and this one retries when you’re back.',
  code: 'S05E04',
  ground: '#141819',
  id: 'test-card',
  kicker: 'You’re offline',
  stills: [
    {
      credit: 'Stranger Things · S01E03 · Holly, Jolly',
      ground: '#141315',
      headline: 'Waiting for a signal.',
      id: 'stranger',
      phonePosition: '46% 0%',
      position: '34% 0%',
      quote: null,
    },
    {
      credit: 'Severance · S01E01 · Good News About Hell',
      ground: '#0f2129',
      headline: 'No signal on this floor.',
      id: 'severance',
      phonePosition: '50% 50%',
      position: '0% 50%',
      quote: null,
    },
    {
      credit: 'Dark · S01E01 · Secrets',
      ground: '#121a1a',
      headline: 'No signal in the caves.',
      id: 'dark',
      phonePosition: '50% 0%',
      position: '0% 50%',
      quote: null,
    },
    {
      credit: 'The X-Files · the opening titles',
      ground: '#161d14',
      headline: 'The signal is out there.',
      id: 'xfiles',
      phonePosition: '62% 0%',
      position: '0% 50%',
      quote: null,
    },
  ],
  title: 'Waiting for a signal.',
} as const;
