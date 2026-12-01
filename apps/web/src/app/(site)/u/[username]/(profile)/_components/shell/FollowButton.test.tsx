// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CIRCLE_HINT_KEY } from '@/lib/circle/circleHint';

import FollowButton from './FollowButton';

const setFollowing = vi.fn();
const showToast = vi.fn();

vi.mock('../../_actions/follow', () => ({
  setFollowing: (...args: unknown[]) => setFollowing(...args),
}));
vi.mock('@/components/ui/toast/showToast', () => ({
  showToast: (...args: unknown[]) => showToast(...args),
}));

afterEach(cleanup);

const settle = () => act(async () => {});

describe('FollowButton', () => {
  it('stays Following once the follow is saved', async () => {
    setFollowing.mockResolvedValue({ ok: true });
    render(
      <FollowButton initialFollowing={false} userId="u1" username="juno" />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Follow' }));
    expect(screen.getByRole('button').textContent).toBe('Following');
    await settle();
    expect(setFollowing).toHaveBeenCalledWith('u1', true);
    expect(screen.getByRole('button').textContent).toBe('Following');
    expect(showToast).not.toHaveBeenCalled();
  });

  it('stays Follow once the unfollow is saved', async () => {
    setFollowing.mockResolvedValue({ ok: true });
    render(<FollowButton initialFollowing userId="u1" username="juno" />);
    fireEvent.click(screen.getByRole('button', { name: 'Following' }));
    await settle();
    expect(setFollowing).toHaveBeenCalledWith('u1', false);
    expect(screen.getByRole('button').textContent).toBe('Follow');
  });

  it('goes back and says so when the API refuses', async () => {
    setFollowing.mockResolvedValue({ ok: false });
    render(
      <FollowButton initialFollowing={false} userId="u1" username="juno" />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Follow' }));
    await settle();
    expect(screen.getByRole('button').textContent).toBe('Follow');
    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({ tone: 'error' }),
    );
  });

  it('says Follow back on a Circle row, then Following', async () => {
    setFollowing.mockResolvedValue({ ok: true });
    render(
      <FollowButton
        followLabel="Follow back"
        initialFollowing={false}
        size="circle"
        userId="u1"
        username="wren"
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Follow back' }));
    expect(screen.getByRole('button').textContent).toBe('Following');
    await settle();
    expect(setFollowing).toHaveBeenCalledWith('u1', true);
    expect(screen.getByRole('button').textContent).toBe('Following');
  });

  it('a saved follow or unfollow forgets the circle hint; a refused one keeps it', async () => {
    const storedHint = '{"v":1,"u":"koen","t":1,"ids":[1]}';
    for (const [initialFollowing, ok] of [
      [false, true],
      [true, true],
      [false, false],
    ] as const) {
      window.localStorage.setItem(CIRCLE_HINT_KEY, storedHint);
      setFollowing.mockResolvedValue({ ok });
      render(
        <FollowButton
          initialFollowing={initialFollowing}
          userId="u1"
          username="juno"
        />,
      );
      fireEvent.click(screen.getByRole('button'));
      await settle();
      expect(window.localStorage.getItem(CIRCLE_HINT_KEY)).toBe(
        ok ? null : storedHint,
      );
      cleanup();
    }
  });
});
