// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { beforeEach, describe, it, vi } from 'vitest';

import PrefetchProvider from '@/lib/navigation/PrefetchProvider';
import { expectPersonLinksOnIntent } from '@/test/policyLink';

import CreatedBy from './cast/CreatedBy';
import CreditBlocks from './episode-modal/CreditBlocks';

const { prefetch } = vi.hoisted(() => ({ prefetch: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ prefetch }) }));
vi.mock('next/link', () => import('@/test/policyLink'));

const person = (id: number, name: string) => ({
  character: 'Sydney',
  id,
  image: '',
  job: '',
  name,
  numberOfEpisodes: 1,
  slug: name.toLowerCase().replaceAll(' ', '-'),
});

/** A show's people prefetch on intent only (`PERSON_PREFETCH`, a cost guard) */
describe('a show’s person links prefetch on intent only', () => {
  beforeEach(() => {
    prefetch.mockClear();
  });

  it('its creators', () => {
    render(<CreatedBy creators={[person(2, 'Christopher Storer')]} />, {
      wrapper: PrefetchProvider,
    });
    expectPersonLinksOnIntent(prefetch);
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
      { wrapper: PrefetchProvider },
    );
    expectPersonLinksOnIntent(prefetch);
  });
});
