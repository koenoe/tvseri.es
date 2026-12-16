import { describe, expect, it } from 'vitest';

import { currentService } from './appService';

const listed = [
  {
    id: 350,
    logo: 'https://image.tmdb.org/t/p/w92/a.jpg',
    logoPath: '/a.jpg',
    name: 'Apple TV',
  },
];

describe('currentService: a saved service as TMDB lists it now', () => {
  it('takes the list’s name and logo by id (a save from before a rename)', () => {
    expect(
      currentService(
        { id: 350, logo: '', logoPath: '', name: 'Apple TV+' },
        listed,
      ),
    ).toEqual(listed[0]);
  });

  it('keeps the saved one when the list doesn’t hold it', () => {
    const saved = { id: 41, logo: '', logoPath: '/i.jpg', name: 'ITVX' };
    expect(currentService(saved, listed)).toBe(saved);
  });
});
