// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { PICTURE_SURFACE } from '@/components/ui/picture/pictureSurface';

import SliceAccordion from './SliceAccordion';

const slice = (id: number) => ({
  backdrop: (
    <>
      <span data-testid={`picture-${id}`} />
      <span data-testid={`shade-${id}`} />
    </>
  ),
  content: <a href={`/${id}`}>Show {id}</a>,
  id,
});

describe('SliceAccordion', () => {
  // Clipped apart by the slice's rounded corners, the bright picture showed
  // through its veil and shade along the edge (187e19cda)
  it('draws a slice’s picture and its shade in one masked layer', () => {
    render(<SliceAccordion slices={[slice(1), slice(2)]} />);

    for (const id of [1, 2]) {
      const layer = screen
        .getByTestId(`picture-${id}`)
        .closest(`[class~="${PICTURE_SURFACE}"]`);
      expect(layer).not.toBeNull();
      expect(layer?.contains(screen.getByTestId(`shade-${id}`))).toBe(true);
    }
  });
});
