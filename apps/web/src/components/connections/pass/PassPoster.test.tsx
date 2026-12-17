// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import PassPoster from './PassPoster';

describe('PassPoster', () => {
  // A run's arrivals sit in an inline span (their landing), where a span's
  // own size is ignored: the placeholder dropped under "Brought in · 1"
  it('is a block box, so its size holds wherever it sits', () => {
    const { container } = render(
      <PassPoster
        className="h-16 w-[43px]"
        poster={null}
        sizes="64px"
        title="The Bear"
      />,
    );
    expect(container.firstElementChild?.classList).toContain('block');
  });
});
