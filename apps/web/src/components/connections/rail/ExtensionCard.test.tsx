// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { CONNECTION_SERVICES } from '@tvseri.es/schemas';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import ExtensionCard from './ExtensionCard';
import ExtensionCardGhost from './ExtensionCardGhost';
import ExtensionPairing from './ExtensionPairing';

const sendMessage = vi.fn();

/** The installed build's answer to the page's ping */
const answer = (reply: unknown) =>
  sendMessage.mockImplementation((_id, message, respond) => {
    if (message?.type === 'ping') {
      queueMicrotask(() => respond(reply));
    }
  });

const installed = (services: ReadonlyArray<string>, version = '0.5.6') => ({
  installed: true,
  services,
  syncs: ['disney'],
  version,
});

beforeEach(() => {
  sendMessage.mockReset();
  vi.stubGlobal('chrome', { runtime: { sendMessage } });
});

afterEach(() => {
  cleanup();
});

const renderCard = async (device: 'chromium' | 'computer' | 'phone') => {
  await act(async () => {
    render(<ExtensionCard device={device} />);
  });
};

describe('ExtensionCard', () => {
  it('says the installed version, its name the way to its page, with no action', async () => {
    answer(installed([...CONNECTION_SERVICES]));
    await renderCard('chromium');
    expect(
      screen
        .getByRole('link', { name: 'Chrome extension' })
        .getAttribute('href'),
    ).toBe('/extension');
    expect(screen.getByText('Installed · 0.5.6')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('offers Add to Chrome when nothing answers', async () => {
    answer(undefined);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    render(<ExtensionCard device="chromium" />);
    await act(async () => {
      await vi.runAllTimersAsync();
    });
    vi.useRealTimers();
    expect(screen.getByText('Not installed')).toBeTruthy();
    expect(
      screen.getByText('Add the extension to Chrome first, then connect here.'),
    ).toBeTruthy();
    const add = screen.getByRole('link', { name: /Add to Chrome/ });
    expect(add.getAttribute('href')).toMatch(/^https:\/\/chromewebstore/);
  });

  it('names the service an old build can’t connect, with the update', async () => {
    answer(
      installed(
        ['netflix', 'prime', 'disney', 'paramount', 'appletv', 'bbc'],
        '0.4.2',
      ),
    );
    await renderCard('chromium');
    expect(screen.getByText('Installed · 0.4.2')).toBeTruthy();
    expect(
      screen.getByText(
        'This version of the extension can’t connect HBO Max yet. Update it first.',
      ),
    ).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'Update the extension' }),
    ).toBeTruthy();
  });

  it('sends another computer’s browser to Chrome, Edge or Brave, unasked', async () => {
    await renderCard('computer');
    expect(sendMessage).not.toHaveBeenCalled();
    expect(
      screen.getByRole('heading', {
        name: 'Bring in your history on a computer',
      }),
    ).toBeTruthy();
    expect(
      screen.getByText(
        'With Chrome, Edge or Brave on a computer, open this page and connect Netflix, Prime Video and the rest. Every episode you’ve watched comes in, with its date.',
      ),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: /Copy the link/ })).toBeTruthy();
  });

  it('sends a phone to Chrome on a computer', async () => {
    await renderCard('phone');
    expect(
      screen.getByText(/^With Chrome on a computer, open this page/),
    ).toBeTruthy();
  });
});

// Where the pre-paint hint knows no extension can answer
// (`data-extension="missing"`), the ghost is the missing card itself, so
// the answer lands in the same box and the rail under it holds still
describe('ExtensionCardGhost', () => {
  it('draws the installed line, or under the hint the missing card, never both', () => {
    const { container } = render(<ExtensionCardGhost />);
    const [slim, missing] = Array.from(container.children);
    expect(slim?.className).toContain(
      '[html[data-extension=missing]_&]:hidden',
    );
    expect(missing?.className).toContain('hidden');
    expect(missing?.className).toContain(
      '[html[data-extension=missing]_&]:block',
    );
    expect(missing?.textContent).toContain('Not installed');
    expect(missing?.textContent).toContain('Add to Chrome');
  });

  it('keeps the drawn missing card out of reach until it is the answer', () => {
    const { container } = render(<ExtensionCardGhost />);
    const missing = container.children[1];
    expect(missing?.hasAttribute('inert')).toBe(true);
    expect(missing?.getAttribute('aria-hidden')).toBe('true');
  });
});

describe('ExtensionPairing', () => {
  it('shows the code to confirm and hands back Open and Cancel', () => {
    const onOpen = vi.fn();
    const onCancel = vi.fn();
    render(
      <ExtensionPairing
        code="K7QM42XD"
        name="Netflix"
        onCancel={onCancel}
        onOpen={onOpen}
        service="netflix"
      />,
    );
    expect(
      screen.getByRole('region', { name: 'Connect Netflix' }),
    ).toBeTruthy();
    expect(screen.getByText('Confirm in the extension')).toBeTruthy();
    expect(screen.getByText('Code K 7 Q M 4 2 X D')).toBeTruthy();
    screen.getByRole('button', { name: 'Open the extension' }).click();
    screen.getByRole('button', { name: 'Cancel' }).click();
    expect(onOpen).toHaveBeenCalledOnce();
    expect(onCancel).toHaveBeenCalledOnce();
  });
});
