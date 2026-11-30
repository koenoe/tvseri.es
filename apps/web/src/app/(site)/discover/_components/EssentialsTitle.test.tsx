// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import EssentialsTitle from './EssentialsTitle';

vi.mock('next/image', () => ({
  default: ({
    alt,
    height,
    sizes,
    src,
    width,
  }: Readonly<{
    alt: string;
    height: number;
    sizes: string;
    src: string;
    width: number;
  }>) => (
    // biome-ignore lint/performance/noImgElement: test double
    <img alt={alt} height={height} sizes={sizes} src={src} width={width} />
  ),
}));

const draw = (logo: string, ratio: number) =>
  render(
    <EssentialsTitle
      href="/network/hbo"
      logo={logo}
      name="HBO"
      ratio={ratio}
      silhouette
    />,
  );

describe('EssentialsTitle', () => {
  // the logo's box was 4:1 until the file loaded, so "Essentials" moved
  // sideways (fixed in 655e3698b)
  it("sizes the logo's box from the file's ratio before it loads", () => {
    draw('https://image.tmdb.org/t/p/w500/hbo.png', 2.5);
    const logo = screen.getByAltText('HBO');
    expect(logo.getAttribute('width')).toBe('100');
    expect(logo.getAttribute('height')).toBe('40');
    expect(logo.getAttribute('sizes')).toBe('50px');
  });
});
