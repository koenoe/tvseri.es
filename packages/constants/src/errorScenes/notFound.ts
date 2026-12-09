export const NOT_FOUND_SCENE = {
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
} as const;
