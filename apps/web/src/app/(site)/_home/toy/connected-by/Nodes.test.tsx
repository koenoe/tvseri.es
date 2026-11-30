// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import PrefetchProvider from '@/lib/navigation/PrefetchProvider';
import { expectPersonLinksOnIntent } from '@/test/policyLink';

import { PersonNode } from './Nodes';

const { prefetch } = vi.hoisted(() => ({ prefetch: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ prefetch, push: vi.fn() }),
}));
vi.mock('next/link', () => import('@/test/policyLink'));

/** The longest kind of name a path brings: three parts and two roles */
const PERSON = {
  characters: ['Detective Sergeant Kelli Lombardo', 'Dr. Faye Miller'],
  id: 1,
  image: '',
  name: 'Mary Elizabeth Winstead-Hartley',
  slug: 'mary-elizabeth-winstead-hartley',
};

describe('PersonNode', () => {
  it('keeps the full text in the hover title and the link’s name', () => {
    render(<PersonNode person={PERSON} />);
    expect(screen.getByText(PERSON.name).getAttribute('title')).toBe(
      PERSON.name,
    );
    expect(
      screen.getByRole('link', {
        name: 'Mary Elizabeth Winstead-Hartley, Detective Sergeant Kelli Lombardo · Dr. Faye Miller',
      }),
    ).toBeTruthy();
  });

  it('hides the empty roles’ box from screen readers', () => {
    const { container } = render(
      <PersonNode person={{ ...PERSON, characters: [] }} />,
    );
    const small = container.querySelector('small');
    expect(small?.getAttribute('aria-hidden')).toBe('true');
  });

  it('prefetches the person on intent only (PERSON_PREFETCH, a cost guard)', () => {
    prefetch.mockClear();
    render(<PersonNode person={PERSON} />, { wrapper: PrefetchProvider });
    expectPersonLinksOnIntent(prefetch);
  });
});
