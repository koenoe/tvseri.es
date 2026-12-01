// @vitest-environment jsdom
import { act } from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { loadedAt } from './testing/loadedAt';
import useHydratedKey from './useHydratedKey';

function Link() {
  const key = useHydratedKey();
  return (
    <a href="/u/koen/calendar" key={key}>
      Calendar
    </a>
  );
}

/** The link the server drew and the one on the page once it has hydrated */
async function hydrate() {
  const container = document.createElement('div');
  container.innerHTML = renderToString(<Link />);
  document.body.append(container);
  const drawn = container.querySelector('a');
  await act(async () => {
    hydrateRoot(container, <Link />, { onRecoverableError: () => undefined });
  });
  const hydrated = container.querySelector('a');
  container.remove();
  return { drawn, hydrated };
}

describe('useHydratedKey', () => {
  // a press that hydrates the island must land on the link it pressed: a
  // new link under the pointer gets no click (CI: the tab pressed before
  // the tabs hydrated never navigated)
  it('keeps the server’s links on the page the server drew', async () => {
    loadedAt('/u/koen');
    const { drawn, hydrated } = await hydrate();
    expect(hydrated).toBe(drawn);
  });

  it('mounts them again when a navigation moved the page before it hydrated', async () => {
    loadedAt('/u/koen', '/u/koen/calendar');
    const { drawn, hydrated } = await hydrate();
    expect(hydrated).not.toBe(drawn);
  });
});
