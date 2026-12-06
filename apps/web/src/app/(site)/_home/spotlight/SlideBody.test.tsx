// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Slide } from '@/lib/home/slide';
import SlideBody from './SlideBody';

const SLIDE: Slide = {
  backdrop: '',
  color: '#101010',
  genre: 'Drama',
  hook: '',
  href: '/1/show',
  id: 1,
  logo: 'https://image.tmdb.org/t/p/w500/logo.png',
  logoRatio: 4,
  rank: '#1 trending this week',
  seasons: '2 seasons',
  title: 'The Show',
  year: '2024',
};

const draw = (slide: Slide) =>
  render(<SlideBody hook="" label="1 of 10" slide={slide} />);

describe('the spotlight logo holds its box', () => {
  it('keeps the held ratio after the logo loads, so a small file does not shrink it', async () => {
    draw(SLIDE);
    const logo = screen.getByRole('img', { name: 'The Show' });
    fireEvent.load(logo);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(logo.style.getPropertyValue('--logo-ratio')).toBe('4');
  });

  it('without the API ratio, holds the intrinsic one until the file loads', async () => {
    draw({ ...SLIDE, logoRatio: null });
    const logo = screen.getByRole('img', { name: 'The Show' });
    expect(Number(logo.style.getPropertyValue('--logo-ratio'))).toBeCloseTo(
      920 / 300,
    );
    fireEvent.load(logo);
    await waitFor(() =>
      expect(logo.style.getPropertyValue('--logo-ratio')).toBe(''),
    );
  });

  it('writes the title in the same held box when the logo fails', () => {
    draw(SLIDE);
    fireEvent.error(screen.getByRole('img', { name: 'The Show' }));
    expect(screen.queryByRole('img', { name: 'The Show' })).toBeNull();
    const title = screen.getByText('The Show');
    expect(title.parentElement?.style.getPropertyValue('--logo-ratio')).toBe(
      '4',
    );
  });
});

describe('the hook line while a signed-in viewer’s own line loads', () => {
  it('holds a ghost for the signed in and the tagline for the signed out, chosen before paint', () => {
    const { container } = render(
      <SlideBody
        hook="Everyone's favorite food inspector is back."
        hookPending
        label="1 of 10"
        slide={SLIDE}
      />,
    );
    const tagline = screen.getByText(
      "Everyone's favorite food inspector is back.",
    );
    expect(tagline.closest('[data-signed-out-only]')).not.toBeNull();
    const ghost = container.querySelector('[data-signed-in-only]');
    expect(ghost?.getAttribute('aria-hidden')).toBe('true');
    // a ghost line: no words of its own
    expect(ghost?.textContent).not.toMatch(/\w/);
  });

  it('draws the line alone once it is known', () => {
    const { container } = render(
      <SlideBody
        hook="Like The Bear, which you finished"
        label="1 of 10"
        slide={SLIDE}
      />,
    );
    expect(screen.getByText('Like The Bear, which you finished')).toBeTruthy();
    expect(container.querySelector('[data-signed-in-only]')).toBeNull();
  });
});
