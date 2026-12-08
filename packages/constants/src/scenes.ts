/** One rotating Sign-In scene shared by web and the native apps. */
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

/** Metadata for one bundled error still (`stills.ts` attaches `StaticImageData` on web). */
export type ErrorStillSpec = Readonly<{
  credit: string;
  ground: string;
  id: string;
  phonePosition: string;
  position: string;
  quote: string | null;
}>;

export type NotFoundStillSpec = ErrorStillSpec &
  Readonly<{
    headline: string;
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

/** Canonical error and sign-in scenes shared by web error pages and iOS. */
export const ERROR_SCENES = {
  dataDown: {
    body: 'TMDB, where our series info comes from, isn’t answering. Your watch history is safe. Try again in a minute.',
    code: 'S05E03',
    kicker: 'Can’t load series',
    still: {
      credit: 'Friends · Ross, season 3',
      ground: '#16110c',
      id: 'friends',
      phonePosition: '50% 60%',
      position: 'center 60%',
      quote: '“We were on a break!”',
    },
    title: 'Our series data is on a break.',
  },
  forbidden: {
    body: 'It’s for admins only. Everything else is open to you.',
    code: 'S04E03',
    kicker: 'Not for you',
    still: {
      credit: 'Severance · S01E01 · Good News About Hell',
      ground: '#0f2129',
      id: 'severance',
      phonePosition: '50% 50%',
      position: 'center 50%',
      quote: null,
    },
    title: 'This one isn’t yours to open.',
  },
  notFound: {
    body: 'The link is broken, or the page has gone. Search for it.',
    bodyWithPick:
      'The link is broken, or the page has gone. Search for it, or let us pick a series for you.',
    code: 'S04E04',
    kicker: 'Page not found',
    stills: [
      {
        credit: 'Lost · Jack, S03E22',
        ground: '#121813',
        headline: 'This page is lost.',
        id: 'lost',
        phonePosition: '52% 30%',
        position: 'center 30%',
        quote: '“We have to go back.”',
      },
      {
        credit: 'The X-Files · the opening titles',
        ground: '#161d14',
        headline: 'The truth is out there. This page isn’t.',
        id: 'xfiles',
        phonePosition: '50% 40%',
        position: 'center 40%',
        quote: null,
      },
      {
        credit: 'Stranger Things · S01E03 · Holly, Jolly',
        ground: '#141315',
        headline: 'This page went missing. We asked the lights.',
        id: 'stranger',
        phonePosition: '50% 40%',
        position: 'center 40%',
        quote: null,
      },
    ],
  },
  offline: {
    body: 'No connection right now. Pages you opened before may still work, and this one retries when you’re back.',
    code: 'Off air',
    ground: '#141819',
    id: 'test-card',
    kicker: 'You’re offline',
    title: 'You’re off air.',
  },
  serverError: {
    body: 'Something broke on our side, not yours. Try again; if it keeps happening, we’re on it.',
    code: 'S05E00',
    kicker: 'Something broke',
    still: {
      credit: 'The IT Crowd · Roy, S01E01',
      ground: '#1a1912',
      id: 'itcrowd',
      phonePosition: '58% 50%',
      position: 'center 50%',
      quote: null,
    },
    title: '“Have you tried turning it off and on again?”',
  },
  signIn: {
    code: 'S04E01',
    kicker: 'Sign in needed',
    primaryAction: 'Sign in',
    scenes: SIGN_IN_SCENES,
    secondaryAction: 'Keep browsing',
  },
} as const;
