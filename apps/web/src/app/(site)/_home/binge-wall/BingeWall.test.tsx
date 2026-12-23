// @vitest-environment jsdom
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { forgetViewer } from '@/components/menu/displayCookie';
import { testWall } from '@/lib/home/bingeWall/testWalls';
import { SIGN_IN_MESSAGE } from '@/lib/marking/copy';
import MarkingProvider from '@/lib/marking/MarkingProvider';

import BingeWallView from './BingeWallView';

const showToast = vi.fn();
vi.mock('@/components/ui/toast/showToast', () => ({
  showToast: (...args: unknown[]) => showToast(...args),
}));
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  useRouter: () => ({ prefetch: () => undefined, push: () => undefined }),
}));

const WALLS = [
  testWall('tonight', [1, 2, 3]),
  testWall('weekend', [11, 12, 13]),
  testWall('month', [21, 22, 23], 'watchlist'),
  testWall('season', [31, 32, 33], 'watching'),
];

const renderWall = () =>
  act(async () => {
    render(
      <MarkingProvider>
        <BingeWallView day="2026-12-23" walls={WALLS} />
      </MarkingProvider>,
    );
  });

const slider = () => screen.getByRole('slider', { name: 'How long' });
const heading = () => screen.getByRole('heading').textContent;
const key = (name: string) => fireEvent.keyDown(slider(), { key: name });
const button = (name: RegExp | string) => screen.getByRole('button', { name });
const opened = (title: string) => screen.queryByRole('group', { name: title });
const closed = (title: string) =>
  waitFor(() => expect(opened(title)).toBeNull());
const watchlist = (title: string) =>
  within(screen.getByRole('group', { name: title })).queryByRole('button', {
    name: /watchlist/i,
  });

beforeEach(async () => {
  forgetViewer();
  showToast.mockReset();
  await renderWall();
});

describe('What to binge', () => {
  it('opens on the weekend; the slider’s keys go through the walls and stop at the ends', () => {
    expect(heading()).toBe('What to binge this weekend');
    expect(slider().getAttribute('aria-valuetext')).toBe('This weekend');

    key('End');
    expect(heading()).toBe('What to binge this winter');
    key('ArrowRight');
    expect(slider().getAttribute('aria-valuenow')).toBe('3');
    key('ArrowLeft');
    expect(heading()).toBe('What to binge this month');
    key('Home');
    expect(heading()).toBe('What to binge tonight');
  });

  it('only the wall in view takes a press; the shorter wall in its corner goes there', () => {
    expect(button(/^Show 11,/).closest('[inert]')).toBeNull();
    expect(button(/^Show 1,/).closest('[inert]')).not.toBeNull();

    fireEvent.click(button('Tonight'));

    expect(heading()).toBe('What to binge tonight');
    expect(button(/^Show 1,/).closest('[inert]')).toBeNull();
  });

  it('a picture opens with its series’ link; Close and Escape give focus back to it', async () => {
    const tile = button(/^Show 12,/);
    fireEvent.click(tile);

    expect(document.activeElement).toBe(button('Close'));
    expect(tile.closest('[inert]')).not.toBeNull();
    expect(
      screen.getByRole('link', { name: 'Open Show 12' }).getAttribute('href'),
    ).toBe('/12/show-12');

    fireEvent.click(button('Close'));
    await closed('Show 12');
    expect(document.activeElement).toBe(tile);

    fireEvent.click(tile);
    fireEvent.keyDown(button('Close'), { key: 'Escape' });
    await closed('Show 12');
    expect(document.activeElement).toBe(tile);
  });

  it('a poster that fails to load leaves the tile to its backdrop', () => {
    const tile = button(/^Show 11,/);
    const pictures = () =>
      [...tile.querySelectorAll<HTMLElement>('[data-picture]')].map(
        ({ dataset }) => dataset.picture,
      );
    expect(pictures()).toEqual(['poster', 'backdrop']);
    const poster = tile.querySelector('[data-picture=poster] img');
    fireEvent.error(poster as Element);
    expect(pictures()).toEqual(['backdrop']);
  });

  it('moving the slider closes an opened picture and keeps focus', async () => {
    fireEvent.click(button(/^Show 12,/));
    slider().focus();
    key('ArrowRight');
    await closed('Show 12');
    expect(document.activeElement).toBe(slider());
  });

  it('the steps move the last night, and stop at one a night and at the most', () => {
    fireEvent.click(button(/^Show 11,/));
    const group = opened('Show 11');
    // eight episodes over a weekend: three a night
    expect(group?.textContent).toContain('Done in 3 nights');

    const fewer = button('Fewer a night');
    fireEvent.click(fewer);
    expect(group?.textContent).toContain('Done in 4 nights');
    fireEvent.click(fewer);
    fireEvent.click(fewer);
    expect(group?.textContent).toContain('Done in 8 nights');
    expect(fewer.getAttribute('aria-disabled')).toBe('true');

    const more = button('More a night');
    for (let press = 0; press < 9; press++) {
      fireEvent.click(more);
    }
    expect(group?.textContent).toContain('Done in 2 nights');
    expect(more.getAttribute('aria-disabled')).toBe('true');
  });

  it('signed out, Watchlist asks to sign in', () => {
    fireEvent.click(button(/^Show 11,/));
    fireEvent.click(watchlist('Show 11') as HTMLElement);
    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({ title: SIGN_IN_MESSAGE }),
    );
  });

  it('a saved pick says so; one they’re in the middle of has no Watchlist button', () => {
    key('End');
    fireEvent.click(button(/^Show 31,/));
    expect(watchlist('Show 31')).toBeNull();
    key('ArrowLeft');
    fireEvent.click(button(/^Show 21,.*on your watchlist/));
    expect(watchlist('Show 21')?.getAttribute('aria-pressed')).toBe('true');
  });
});
