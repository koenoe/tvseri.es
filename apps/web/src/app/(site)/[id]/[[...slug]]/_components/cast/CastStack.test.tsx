// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { CastStackSkeleton } from './CastStack';

describe('CastStackSkeleton', () => {
  // The faces overlap 10px: a see-through ghost painted the overlap twice
  // (a brighter lens with both edges), where the photos stack opaque
  it('stacks opaque ghosts ringed in the page colour, as the photos stack', () => {
    const { container } = render(<CastStackSkeleton />);
    const faces = Array.from(container.querySelectorAll('.rounded-full'));
    expect(faces).toHaveLength(6);
    for (const face of faces) {
      const classes = Array.from(face.classList);
      expect(classes).toContain('border-2');
      expect(classes).toContain('border-(--color-page)');
      expect(classes).toContain(
        'bg-[color-mix(in_srgb,var(--color-page)_95%,white)]',
      );
      // nothing see-through left on the fill or the ring
      expect(
        classes.filter((name) => /^(bg|border)-.*\/\d+$/.test(name)),
      ).toEqual([]);
      expect(classes).not.toContain('border-transparent');
    }
  });
});
