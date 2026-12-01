import { describe, expect, it } from 'vitest';

import { heroDescriptionClass } from './heroLayout';

const words = (length: number) => 'a'.repeat(length);

describe('heroDescriptionClass', () => {
  // Avatar: Seven Havens' 382 characters fit three lines at 1440: the
  // guessed Read more left after hydration and the page rose 28px
  it('keeps the guessed Read more’s room at 1440 for a synopsis past the guess', () => {
    const classes = heroDescriptionClass(words(382));
    expect(classes).toContain('md:min-h-[112px]');
    expect(classes).toContain('max-md:min-h-[94px]');
  });

  it('keeps it on phones only where only the phone guessed it', () => {
    const classes = heroDescriptionClass(words(142));
    expect(classes).toContain('max-md:min-h-[94px]');
    expect(classes).not.toContain('md:min-h-[112px]');
  });

  it('reserves nothing for a synopsis that always fits', () => {
    expect(heroDescriptionClass(words(100))).not.toContain('min-h');
  });
});
