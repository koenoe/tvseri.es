/** One rotating Sign-In scene shared with the native apps. */
type SignInScene = Readonly<{
  backdrop: string | null;
  body: string;
  credit: string;
  ground: string;
  id: string;
  phonePosition: string;
  position: string;
  quote: string | null;
  show: string;
  title: string;
}>;

const SIGN_IN_SCENES = [
  {
    backdrop: null,
    body: 'Your library, watch history and schedule live here. Joining is free — sign in with an email code.',
    credit: 'Severance · S01E01 · Good News About Hell',
    ground: '#0f2129',
    id: 'severance',
    phonePosition: '50% 50%',
    position: 'center 50%',
    quote: null,
    show: 'Severance',
    title: 'This floor is for members.',
  },
  {
    backdrop:
      'https://image.tmdb.org/t/p/w1280/j5w04XEuFv85N3RIovXBJIHxjSb.jpg',
    body: 'Track what you’ve watched, where you are in a series, and when new episodes air. Joining is free.',
    credit: 'Twin Peaks · Dale Cooper, S01E01',
    ground: '#1b1713',
    id: 'twin-peaks',
    phonePosition: '50% 38%',
    position: 'center 38%',
    quote: '“Diane, 11:30 a.m., February 24th.”',
    show: 'Twin Peaks',
    title: 'Diane, log the episode.',
  },
  {
    backdrop:
      'https://image.tmdb.org/t/p/w1280/aJtG4txtmiRHwAAqENQHZvBs6kY.jpg',
    body: 'Keep your watchlist, watching progress and finished series in order. Sign in with an email code.',
    credit: 'The Bear · S02E07 · Forks',
    ground: '#14181b',
    id: 'the-bear',
    phonePosition: '50% 35%',
    position: 'center 35%',
    quote: '“Every second counts.”',
    show: 'The Bear',
    title: 'Every episode counts.',
  },
  {
    backdrop:
      'https://image.tmdb.org/t/p/w1280/63FA8vwSZnXkGxedrDQwni4JuZN.jpg',
    body: 'Your library, watch history and year in review stay in sync between iPhone and the web. Joining is free.',
    credit: 'Breaking Bad · Walter White, S05E07',
    ground: '#14120e',
    id: 'breaking-bad',
    phonePosition: '50% 35%',
    position: 'center 35%',
    quote: '“Say my name.”',
    show: 'Breaking Bad',
    title: 'Sign in so we know who’s watching.',
  },
  {
    backdrop:
      'https://image.tmdb.org/t/p/w1280/lNpkvX2s8LGB0mjGODMT4o6Up7j.jpg',
    body: 'Mark episodes as you go, snooze series that can wait, and see when returning seasons air next.',
    credit: 'The Sopranos · Tony Soprano, S06E15',
    ground: '#171311',
    id: 'sopranos',
    phonePosition: '50% 30%',
    position: 'center 30%',
    quote: '“Remember when is the lowest form of conversation.”',
    show: 'The Sopranos',
    title: 'Sign in. We’ll keep the ledger.',
  },
  {
    backdrop:
      'https://image.tmdb.org/t/p/w1280/A5lVyejMsP5G7rAJBwU9ug3Wzou.jpg',
    body: 'Log episodes as you finish them, save favourites and check your stats. Joining is free.',
    credit: 'Mad Men · Don Draper, S04E07',
    ground: '#161618',
    id: 'mad-men',
    phonePosition: '50% 35%',
    position: 'center 35%',
    quote: null,
    show: 'Mad Men',
    title: 'That’s what the watchlist is for.',
  },
  {
    backdrop:
      'https://image.tmdb.org/t/p/w1280/bcdUYUFk8GdpZJPiSAas9UeocLH.jpg',
    body: 'Your shelves, calendar, history and stats live in your account. Joining is free — just an email code.',
    credit: 'Succession · Logan Roy, S04E02',
    ground: '#12141e',
    id: 'succession',
    phonePosition: '50% 32%',
    position: 'center 32%',
    quote: '“You are not serious people.”',
    show: 'Succession',
    title: 'Serious watchers sign in.',
  },
  {
    backdrop:
      'https://image.tmdb.org/t/p/w1280/75HgaphatW0PDI3XIHQWZUpbhn6.jpg',
    body: 'Sign in so your watched episodes, snoozed series and upcoming air dates stay in order.',
    credit: 'Dark · S01E01 · Secrets',
    ground: '#121a1a',
    id: 'dark',
    phonePosition: '50% 40%',
    position: 'center 40%',
    quote: '“The beginning is the end, and the end is the beginning.”',
    show: 'Dark',
    title: 'Keep track of which timeline you’re on.',
  },
  {
    backdrop:
      'https://image.tmdb.org/t/p/w1280/t15KHp3iNfHVQBNIaqUGW12xQA4.jpg',
    body: 'Your watchlist, history and weekly airings live in your account. Joining is free — just an email code.',
    credit: 'Better Call Saul · Jimmy McGill, S01E01',
    ground: '#16120e',
    id: 'better-call-saul',
    phonePosition: '50% 35%',
    position: 'center 35%',
    quote: '“It’s showtime, folks.”',
    show: 'Better Call Saul',
    title: 'Better sign in.',
  },
  {
    backdrop:
      'https://image.tmdb.org/t/p/w1280/ajztm40qDPqMONaSJhQ2PaNe2Xd.jpg',
    body: 'Sign in with an email code to track your series, keep a watchlist and follow friends’ profiles.',
    credit: 'Andor · Kino Loy, S01E10',
    ground: '#161010',
    id: 'andor',
    phonePosition: '50% 35%',
    position: 'center 35%',
    quote: '“One way out.”',
    show: 'Andor',
    title: 'One way in.',
  },
  {
    backdrop:
      'https://image.tmdb.org/t/p/w1280/nE94ejEbzNCU48bW1oju0dqBONz.jpg',
    body: 'Track what you’re watching, save favourites and keep count of every season. Joining is free.',
    credit: 'Ted Lasso · Ted Lasso, S01E08',
    ground: '#121c20',
    id: 'ted-lasso',
    phonePosition: '50% 35%',
    position: 'center 35%',
    quote: '“Be curious, not judgmental.”',
    show: 'Ted Lasso',
    title: 'Believe in a tidy watchlist.',
  },
  {
    backdrop:
      'https://image.tmdb.org/t/p/w1280/gPQppUnLx9vqPDLz3WwZ2HJsNbt.jpg',
    body: 'Log what you’ve seen, snooze series for later and check your year in review. Sign in with an email code.',
    credit: 'Slow Horses · S01E01 · Failure’s Contagious',
    ground: '#0e1620',
    id: 'slow-horses',
    phonePosition: '50% 35%',
    position: 'center 35%',
    quote: null,
    show: 'Slow Horses',
    title: 'Slough House keeps files. So do we.',
  },
] as const satisfies ReadonlyArray<SignInScene>;

export const SIGN_IN_SCENE = {
  code: 'S04E01',
  kicker: 'Sign in needed',
  primaryAction: 'Sign in',
  scenes: SIGN_IN_SCENES,
  secondaryAction: 'Keep browsing',
} as const;
