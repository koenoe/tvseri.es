// @vitest-environment jsdom
import { act } from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import { userGlyph } from '@/components/ui/icon/glyphs';

const route = vi.hoisted(() => ({ pathname: '/settings/profile' }));
vi.mock('next/navigation', () => ({ usePathname: () => route.pathname }));

import NavRow from './NavRow';

const rows = () => (
  <ul>
    <NavRow glyph={userGlyph} href="/settings/profile" label="Profile">
      line
    </NavRow>
    <NavRow glyph={userGlyph} href="/settings/import" label="Import">
      line
    </NavRow>
  </ul>
);

describe('NavRow', () => {
  // a tap elsewhere can navigate before the rows hydrate: they then hydrate
  // on the new page over the old one's HTML. The open row's pill is an
  // element, so React redraws them (only attributes would stay the server's,
  // as the profile tabs' did: `useHydratedKey`)
  it('marks the open page when it hydrates after a navigation to another', async () => {
    route.pathname = '/settings/profile';
    const container = document.createElement('div');
    container.innerHTML = renderToString(rows());
    document.body.append(container);
    route.pathname = '/settings/import';
    await act(async () => {
      hydrateRoot(container, rows(), { onRecoverableError: () => undefined });
    });
    const marked = [...container.querySelectorAll('a[aria-current="page"]')];
    expect(marked.map((link) => link.getAttribute('href'))).toEqual([
      '/settings/import',
    ]);
    expect(container.querySelectorAll('[data-pill]')).toHaveLength(1);
    container.remove();
  });
});
