// @vitest-environment jsdom
import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import LanePoster from './LanePoster';

describe('LanePoster', () => {
  // The also-watching row holds it in an inline link, where a plain span's
  // size is ignored: its rows came out shorter than their placeholder. A
  // block, as Tailwind's preflight draws the image it stands in for.
  it('holds the image’s box when there is no poster', () => {
    const { container } = render(<LanePoster src="" width={40} />);
    expect(container.firstElementChild?.classList).toContain('block');
  });

  it('holds the image’s box once the poster fails', () => {
    const { container } = render(
      <LanePoster src="https://image.tmdb.org/t/p/w92/x.jpg" width={40} />,
    );
    const image = container.querySelector('img');
    if (!image) throw new Error('expected the poster');
    fireEvent.error(image);
    expect(container.querySelector('img')).toBeNull();
    expect(container.firstElementChild?.classList).toContain('block');
  });
});
