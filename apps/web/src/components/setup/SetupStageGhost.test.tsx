// @vitest-environment jsdom

import { cleanup, render } from '@testing-library/react';
import { SETUP_PARTS, type SetupPart } from '@tvseri.es/schemas';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SetupStage } from './SetupPreview';
import SetupStageGhost from './SetupStageGhost';
import { FAN_SLOT } from './setupStage';

vi.mock('next/image', () => ({
  // the box is its frame's: the picture itself doesn't matter here
  default: () => <span />,
}));

afterEach(cleanup);

/** The ghost shape each step shows, and how many shapes it holds */
const SHAPE: Readonly<
  Record<SetupPart, Readonly<{ count: number; name: string }>>
> = {
  history: { count: 3, name: 'history' },
  services: { count: 6, name: 'services' },
  username: { count: 1, name: 'username' },
  watched: { count: 3, name: 'fan' },
  watching: { count: 3, name: 'fan' },
};

const classesOf = (element: Element | null) =>
  (element?.getAttribute('class') ?? '').split(/\s+/).filter(Boolean);

/** Classes that place a box: sizes, offsets, rotations, corners, ratio */
const GEOMETRY =
  /^(?:lg:)?(?:-?translate-|-?rotate-|w-|aspect-|rounded-|absolute$|z-)/;
const geometryOf = (element: Element | null) =>
  classesOf(element)
    .filter((name) => GEOMETRY.test(name))
    .sort();

describe('SetupStageGhost', () => {
  it.each(SETUP_PARTS)(
    'draws the %s step’s own art, shown on that step only',
    (part) => {
      const { container } = render(<SetupStageGhost />);
      const { count, name } = SHAPE[part];
      const stage = container.querySelector(`[data-stage-ghost="${name}"]`);
      expect(classesOf(stage)).toContain('hidden');
      expect(
        classesOf(stage).some((token) =>
          token.startsWith(`[html[data-setup=${part}]_&]:`),
        ),
      ).toBe(true);
      // no other step's art shows on this one
      for (const other of container.querySelectorAll('[data-stage-ghost]')) {
        if (other === stage) continue;
        expect(other.getAttribute('class')).not.toContain(
          `[html[data-setup=${part}]_&]`,
        );
      }
      const shapes =
        name === 'fan'
          ? stage?.querySelectorAll('[data-placeholder]')
          : name === 'history'
            ? stage?.firstElementChild?.children
            : name === 'username'
              ? stage?.querySelectorAll(':scope > span:first-child')
              : stage?.children;
      expect(shapes?.length).toBe(count);
    },
  );

  // the ghost's posters and the art's are one geometry (`setupStage.ts`)
  it.each(['watching', 'watched'] as const)(
    'puts each poster where %s’s fan puts it',
    (mode) => {
      const ghost = render(<SetupStageGhost />).container;
      const art = render(
        <SetupStage
          handle={null}
          next={mode}
          posters={['/a.jpg', '/b.jpg', '/c.jpg']}
          services={[]}
        />,
      ).container;
      for (const slot of Object.values(FAN_SLOT)) {
        const drawn = art.querySelector(`[data-slot="${slot}"]`);
        expect(drawn, slot).not.toBeNull();
        expect(
          geometryOf(ghost.querySelector(`[data-placeholder="${slot}"]`)),
          slot,
        ).toEqual(geometryOf(drawn));
      }
    },
  );
});
