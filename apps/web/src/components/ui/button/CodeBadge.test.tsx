// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import CodeBadge from './CodeBadge';

const classesOf = (code: string) =>
  new Set(screen.getByText(code).className.split(' '));

describe('CodeBadge', () => {
  it('keeps the code look at 24px and 54px wide on a Stats card', () => {
    render(<CodeBadge code="S01E01" size="card" />);
    const classes = classesOf('S01E01');
    expect(classes).toContain('h-6');
    expect(classes).toContain('min-w-[54px]');
    expect(classes).not.toContain('min-w-14');
    expect(classes).toContain('font-medium');
  });

  it('draws the tile caption’s smaller 20px badge in its own type, not the code’s', () => {
    render(<CodeBadge code="S04E02" size="tile" />);
    const classes = classesOf('S04E02');
    for (const kept of ['h-5', 'px-[5px]', 'text-[11px]', 'font-semibold']) {
      expect(classes).toContain(kept);
    }
    for (const replaced of [
      'h-6',
      'px-1.5',
      'text-caption',
      'font-medium',
      'min-w-14',
    ]) {
      expect(classes).not.toContain(replaced);
    }
  });
});
