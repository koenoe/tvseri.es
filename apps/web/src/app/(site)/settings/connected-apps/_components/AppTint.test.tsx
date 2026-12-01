// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { Suspense } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import AppTile from '@/components/brand/AppTile';
import AppStatus from './AppStatus';
import { AppsAccordion, AppToggle } from './AppsAccordion';
import AppTint from './AppTint';

afterEach(cleanup);

/** Plex's row: its tint and its toggle, Plex live or not */
async function plexRow(live: boolean) {
  let view: ReturnType<typeof render> | undefined;
  await act(async () => {
    view = render(
      <Suspense>
        <AppsAccordion needsYou={Promise.resolve('')}>
          <AppTint app="plex" live={live} />
          <AppToggle app="plex" name="Plex" />
        </AppsAccordion>
      </Suspense>,
    );
  });
  const tint = view?.container.querySelector('[aria-hidden]') as HTMLElement;
  return tint;
}

describe('the open row’s colour', () => {
  it('tints only a live row, only while it is open', async () => {
    const tint = await plexRow(true);
    // Plex's own colours, read by the tinted surface
    expect(tint.className).toContain('[--card-brand:var(--color-plex)]');
    expect(tint.className).toContain('opacity-0');
    expect(tint.className).toContain('duration-360');
    fireEvent.click(screen.getByRole('button', { name: 'Open Plex' }));
    expect(tint.className).toContain('opacity-100');
    fireEvent.click(screen.getByRole('button', { name: 'Hide Plex' }));
    expect(tint.className).toContain('opacity-0');
  });

  it('leaves a row that isn’t live neutral, open or not', async () => {
    const tint = await plexRow(false);
    fireEvent.click(screen.getByRole('button', { name: 'Open Plex' }));
    expect(tint.className).toContain('opacity-0');
  });
});

describe('a row’s marks', () => {
  it('greys a tile this browser can’t connect', () => {
    const { container } = render(<AppTile app="netflix" muted />);
    expect((container.firstElementChild as HTMLElement).className).toContain(
      'grayscale',
    );
  });

  it('marks unavailable with a dash, the words still at full strength', () => {
    const { container } = render(<AppStatus dot="dash">Not here</AppStatus>);
    const mark = container.querySelector('[aria-hidden]') as HTMLElement;
    expect(mark.className).toContain('bg-size-[100%_2px]');
    expect((container.firstElementChild as HTMLElement).className).toContain(
      'text-white/60',
    );
  });
});
