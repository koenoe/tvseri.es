// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { setTitleDraft } from '../admin/heroDraft';
import HeroTitle from './HeroTitle';

const SERVED = 'https://image.tmdb.org/t/p/w500/served.png';
const PICKED = 'https://image.tmdb.org/t/p/w500/picked.png';

const hero = () => <HeroTitle logo={SERVED} seriesId={7} title="The Bear" />;

beforeEach(() => {
  setTitleDraft(7, undefined);
});

describe('HeroTitle', () => {
  it('is the served logo as the page’s heading', () => {
    render(hero());
    const heading = screen.getByRole('heading', { level: 1 });
    expect(heading.querySelector('img')?.getAttribute('src')).toContain(
      'served.png',
    );
  });

  it('shows an admin’s picked logo in its place', async () => {
    render(hero());
    act(() => {
      setTitleDraft(7, { height: 80, kind: 'logo', url: PICKED, width: 300 });
    });
    await expect
      .poll(() => document.querySelector('h1 img')?.getAttribute('src'))
      .toContain('picked.png');
  });

  it('writes the title for a pick of no logo, and serves its own again once the pick is gone', async () => {
    render(hero());
    act(() => {
      setTitleDraft(7, { kind: 'text' });
    });
    await expect.poll(() => document.querySelector('h1 img')).toBeNull();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'The Bear',
    );
    act(() => {
      setTitleDraft(7, undefined);
    });
    expect(document.querySelector('h1 img')?.getAttribute('src')).toContain(
      'served.png',
    );
  });
});
