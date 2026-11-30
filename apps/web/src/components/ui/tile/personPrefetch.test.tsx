// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import Face, { type FaceLook } from '@/components/ui/faces/Face';
import PrefetchProvider from '@/lib/navigation/PrefetchProvider';
import { expectPersonLinksOnIntent } from '@/test/policyLink';
import { sourceFiles } from '@/test/sourceFiles';

import { PERSON_PREFETCH } from './tilePrefetch';

const { prefetch } = vi.hoisted(() => ({ prefetch: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ prefetch }) }));
vi.mock('next/link', () => import('@/test/policyLink'));

/**
 * A person page is the costliest to generate, and a show's cast or an
 * episode's credits put dozens of names in view at once: every person link
 * prefetches on intent only (`PERSON_PREFETCH`), never as it scrolls into
 * view. A cost guard: the viewport default there would multiply the
 * functions and API reads a show page costs. The places render their own
 * check where they can (`personLinks.test.tsx`, `Nodes.test.tsx`).
 */

const SRC = path.join(import.meta.dirname, '../../..');

/** Every place that links to a person page with a `TileLink` */
const PERSON_LINK_PLACES = [
  'app/(site)/[id]/[[...slug]]/_components/cast/CreatedBy.tsx',
  'app/(site)/[id]/[[...slug]]/_components/episode-modal/CreditBlocks.tsx',
  'app/(site)/_home/toy/connected-by/Nodes.tsx',
  'app/(site)/discover/_components/GoDeeperCard.tsx',
  'app/(site)/person/[id]/[[...slug]]/_components/Collaborators.tsx',
  'components/ui/faces/Face.tsx',
];

const LOOK: FaceLook = {
  caption: '',
  link: '',
  name: '',
  photo: '',
  role: '',
  size: 96,
  sizes: '48px',
};

describe('person links prefetch on intent only', () => {
  it('is the policy', () => {
    expect(PERSON_PREFETCH).toBe('intent');
  });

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
      { wrapper: PrefetchProvider },
    );
    expectPersonLinksOnIntent(prefetch);
  });

  it('every place that links to a person passes PERSON_PREFETCH, and a new one must join the list', () => {
    const sources = sourceFiles(SRC).map((file) => ({
      file: path.relative(SRC, file),
      text: readFileSync(file, 'utf8'),
    }));
    // biome flags an unused import, so importing it is passing it
    const passing = sources
      .filter(({ text }) =>
        /import \{[^}]*\bPERSON_PREFETCH\b[^}]*\} from '@\/components\/ui\/tile\/tilePrefetch'/.test(
          text,
        ),
      )
      .map(({ file }) => file);
    expect(passing.sort()).toEqual([...PERSON_LINK_PLACES].sort());
    // a TileLink beside a person path is a person link
    const linking = sources
      .filter(
        ({ text }) => /<TileLink\b/.test(text) && /\bpersonPath\(/.test(text),
      )
      .map(({ file }) => file);
    expect(PERSON_LINK_PLACES).toEqual(expect.arrayContaining(linking));
  });
});
