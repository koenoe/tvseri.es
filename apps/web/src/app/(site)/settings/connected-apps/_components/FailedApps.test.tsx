// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { CONNECTION_SERVICES } from '@tvseri.es/schemas';
import { describe, expect, it, vi } from 'vitest';

import FailedApps from './FailedApps';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

describe('FailedApps', () => {
  it('names each app that failed, each with its own Try again', () => {
    render(<FailedApps ids={['netflix', 'plex']} />);
    expect(
      screen.getAllByRole('alert').map((line) => line.textContent),
    ).toEqual([
      expect.stringMatching(/^Netflix didn’t load\./),
      expect.stringMatching(/^Plex didn’t load\./),
    ]);
    expect(screen.getAllByRole('button')).toHaveLength(2);
  });

  it('says it once when none could be read', () => {
    const { rerender } = render(<FailedApps ids={CONNECTION_SERVICES} />);
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(
      screen.getByText('Your streaming services didn’t load.'),
    ).toBeTruthy();
    rerender(<FailedApps ids={['plex', ...CONNECTION_SERVICES]} />);
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(screen.getByText('Your connected apps didn’t load.')).toBeTruthy();
  });
});
