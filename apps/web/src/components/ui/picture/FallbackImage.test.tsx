// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import FallbackImage from './FallbackImage';

vi.mock('next/image', () => ({
  default: ({
    alt,
    onError,
    src,
  }: Readonly<{ alt: string; onError?: () => void; src: string }>) => (
    // biome-ignore lint/performance/noImgElement: next/image's stand-in
    <img alt={alt} onError={onError} src={src} />
  ),
}));

const FALLBACK = <span data-testid="fallback" />;

describe('FallbackImage', () => {
  it('draws the image while it loads', () => {
    render(
      <FallbackImage
        alt="Dark"
        fallback={FALLBACK}
        height={3}
        src="/a.jpg"
        width={2}
      />,
    );
    expect(screen.getByRole('img', { name: 'Dark' })).toBeTruthy();
    expect(screen.queryByTestId('fallback')).toBeNull();
  });

  it('draws the placeholder in its place once it fails, never a broken image', () => {
    render(
      <FallbackImage
        alt="Dark"
        fallback={FALLBACK}
        height={3}
        src="/a.jpg"
        width={2}
      />,
    );
    fireEvent.error(screen.getByRole('img', { name: 'Dark' }));
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByTestId('fallback')).toBeTruthy();
  });

  it('tries again for a new source', () => {
    const { rerender } = render(
      <FallbackImage
        alt="Dark"
        fallback={FALLBACK}
        height={3}
        src="/a.jpg"
        width={2}
      />,
    );
    fireEvent.error(screen.getByRole('img', { name: 'Dark' }));
    rerender(
      <FallbackImage
        alt="Dark"
        fallback={FALLBACK}
        height={3}
        src="/b.jpg"
        width={2}
      />,
    );
    expect(screen.getByRole('img', { name: 'Dark' })).toBeTruthy();
  });
});
