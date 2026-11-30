// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import CreatedBy from '@/app/(site)/[id]/[[...slug]]/_components/cast/CreatedBy';
import CreditBlocks from '@/app/(site)/[id]/[[...slug]]/_components/episode-modal/CreditBlocks';
import Face, { type FaceLook } from '@/components/ui/faces/Face';
import PrefetchProvider from '@/lib/navigation/PrefetchProvider';

const { prefetch } = vi.hoisted(() => ({ prefetch: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ prefetch }) }));
// Next's Link without the router: the anchor, and its prefetch policy as data
vi.mock('next/link', () => ({
  default: ({
    children,
    prefetch: policy,
    ...rest
  }: Readonly<{ children?: ReactNode; prefetch?: unknown }>) => (
    <a data-prefetch={String(policy)} {...rest}>
      {children}
    </a>
  ),
}));

const wrapper = PrefetchProvider;

const LOOK: FaceLook = {
  caption: '',
  link: '',
  name: '',
  photo: '',
  role: '',
  size: 96,
  sizes: '48px',
};

const person = (id: number, name: string) => ({
  character: 'Sydney',
  id,
  image: '',
  job: '',
  name,
  numberOfEpisodes: 1,
  slug: name.toLowerCase().replaceAll(' ', '-'),
});

/**
 * A person page is the costliest to generate, and a show's cast or an
 * episode's credits put dozens of names in view at once: every person link
 * prefetches on intent only (`PERSON_PREFETCH`), never as it scrolls into
 * view. A cost guard: the viewport default here would multiply the
 * functions and API reads a show page costs.
 */
describe('person links prefetch on intent only', () => {
  beforeEach(() => {
    prefetch.mockClear();
  });

  const expectIntentOnly = () => {
    const links = screen
      .getAllByRole('link')
      .filter((link) => link.getAttribute('href')?.startsWith('/person/'));
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      // `false`: Next never prefetches it in the viewport
      expect(link.dataset.prefetch, link.getAttribute('href') ?? '').toBe(
        'false',
      );
    }
    expect(prefetch).not.toHaveBeenCalled();
    const [first] = links;
    if (first) {
      fireEvent.mouseEnter(first);
    }
    expect(prefetch).toHaveBeenCalledWith(first?.getAttribute('href'));
  };

  it('a cast face', () => {
    render(
      <Face
        alt=""
        href="/person/1/ayo-edebiri"
        image=""
        label="Ayo Edebiri as Sydney"
        look={LOOK}
        name="Ayo Edebiri"
        role="Sydney"
      />,
      { wrapper },
    );
    expectIntentOnly();
  });

  it('a show’s creators', () => {
    render(<CreatedBy creators={[person(2, 'Christopher Storer')]} />, {
      wrapper,
    });
    expectIntentOnly();
  });

  it('an episode’s credits roll, names and pairs', () => {
    render(
      <CreditBlocks
        blocks={[
          {
            kind: 'names',
            people: [person(3, 'Joanna Calo')],
            role: 'Directed by',
          },
          {
            kind: 'pairs',
            people: [person(4, 'Jeremy Allen White')],
            role: 'Starring',
          },
        ]}
      />,
      { wrapper },
    );
    expectIntentOnly();
  });
});
