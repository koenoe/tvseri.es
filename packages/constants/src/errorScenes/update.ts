/**
 * The app's update screen: the server no longer takes the member's build. The
 * app bundles these pictures and draws `backdrop` for one it doesn't have, so
 * a still can be added here without a release.
 */
export const UPDATE_SCENE = {
  action: 'Update',
  body: 'This version of the app no longer works with tvseri.es. Update it to carry on.',
  /** 426, the answer such a build gets. */
  code: 'S04E26',
  kicker: 'Update needed',
  stills: [
    {
      backdrop:
        'https://image.tmdb.org/t/p/w1280/2emkZBBiZG7pE7RBuIWtbKZ2a33.jpg',
      credit: 'Columbo',
      ground: '#1b130f',
      headline: 'Just one more thing.',
      id: 'columbo',
      phonePosition: '88% 0%',
      position: '100% 0%',
      quote: null,
    },
    {
      backdrop:
        'https://image.tmdb.org/t/p/w1280/AbzqCDE1LAG5jyFQdXUk3nrOOjZ.jpg',
      credit: 'Knight Rider · KITT',
      ground: '#070709',
      headline: 'Even KITT needs updates.',
      id: 'knightrider',
      phonePosition: '48% 0%',
      position: '0% 0%',
      quote: null,
    },
    {
      backdrop:
        'https://image.tmdb.org/t/p/w1280/2z1A3Iz32fC684FFAuqWUjz7f0y.jpg',
      credit: 'Monty Python’s Flying Circus',
      ground: '#151515',
      headline: 'And now for something completely different.',
      id: 'montypython',
      phonePosition: '80% 0%',
      position: '100% 0%',
      quote: null,
    },
    {
      backdrop:
        'https://image.tmdb.org/t/p/w1280/92BAlKhk18RsjBCSSLF6YhQZpUU.jpg',
      credit: 'The Prisoner · S01E01 · Arrival',
      ground: '#17131a',
      headline: 'This version’s number is up.',
      id: 'prisoner',
      phonePosition: '62% 0%',
      position: '0% 0%',
      quote: null,
    },
    {
      backdrop:
        'https://image.tmdb.org/t/p/w1280/7d8jXKn11oalRFxmbXeKShvN0Qv.jpg',
      credit: 'Quantum Leap · Sam Beckett',
      ground: '#0a1c3e',
      headline: 'Leap to the new version.',
      id: 'quantumleap',
      phonePosition: '50% 0%',
      position: '0% 0%',
      quote: null,
    },
    {
      backdrop:
        'https://image.tmdb.org/t/p/w1280/4DHMLYjiLwUyagBsiyEEZ4gKzb2.jpg',
      credit: 'Thunderbirds · Thunderbird 2',
      ground: '#10161c',
      headline: 'The new version is go.',
      id: 'thunderbirds',
      phonePosition: '10% 0%',
      position: '50% 0%',
      quote: null,
    },
    {
      backdrop:
        'https://image.tmdb.org/t/p/w1280/1BLB9Fg0mZeArORKteomNxROb7F.jpg',
      credit: 'The Twilight Zone · Rod Serling',
      ground: '#121212',
      headline: 'This version is in another dimension.',
      id: 'twilightzone',
      phonePosition: '83% 0%',
      position: '100% 0%',
      quote: null,
    },
  ],
} as const;
