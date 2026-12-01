// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { pingExtension } from './extension';
import useExtension, { useExtensionPing } from './useExtension';

vi.mock('./extension', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./extension')>();
  return { ...actual, pingExtension: vi.fn(actual.pingExtension) };
});

const sendMessage = vi.fn();

/** One card's view of the ping */
function Probe({ name }: Readonly<{ name: string }>) {
  const ping = useExtensionPing(true, 'supported');
  const text =
    ping.state === 'answered'
      ? `${name}: ${ping.found?.version ?? 'missing'}`
      : `${name}: ${ping.state}`;
  return <p>{text}</p>;
}

const pings = () =>
  sendMessage.mock.calls.filter(([, message]) => message?.type === 'ping')
    .length;

beforeEach(() => {
  sendMessage.mockReset();
  sendMessage.mockImplementation((_id, _message, reply) =>
    queueMicrotask(() =>
      reply({ installed: true, services: ['netflix'], version: '0.2.0' }),
    ),
  );
  vi.stubGlobal('chrome', { runtime: { sendMessage } });
});

afterEach(() => {
  cleanup();
});

describe('useExtensionPing', () => {
  it('pings once for the whole page, however many cards ask', async () => {
    await act(async () => {
      render(
        <>
          <Probe name="netflix" />
          <Probe name="bbc" />
          <Probe name="line" />
        </>,
      );
    });
    expect(screen.getByText('netflix: 0.2.0')).toBeTruthy();
    expect(screen.getByText('bbc: 0.2.0')).toBeTruthy();
    expect(screen.getByText('line: 0.2.0')).toBeTruthy();
    expect(pings()).toBe(1);

    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(pings()).toBe(2);
  });

  // Add to Chrome opens the store in a tab of the same window: coming back
  // focuses the window without the page's tab ever hiding
  it('asks again when the window gets focus back', async () => {
    await act(async () => {
      render(<Probe name="netflix" />);
    });
    expect(pings()).toBe(1);
    await act(async () => {
      window.dispatchEvent(new Event('focus'));
    });
    expect(pings()).toBe(2);
  });

  it('reads a ping that throws as nothing installed', async () => {
    vi.mocked(pingExtension).mockRejectedValueOnce(new Error('boom'));
    await act(async () => {
      render(<Probe name="netflix" />);
    });
    expect(screen.getByText('netflix: missing')).toBeTruthy();
  });

  it('starts from checking again once nothing on the page asks', async () => {
    let view: ReturnType<typeof render> | undefined;
    await act(async () => {
      view = render(<Probe name="netflix" />);
    });
    view?.unmount();
    sendMessage.mockImplementation(() => undefined);
    render(<Probe name="netflix" />);
    expect(screen.getByText('netflix: checking')).toBeTruthy();
  });
});

describe('useExtension', () => {
  function Card({
    service,
  }: Readonly<{ service: 'disney' | 'hbomax' | 'netflix' | 'paramount' }>) {
    const { check } = useExtension(service, true, 'supported');
    return <p>{`${service}: ${check}`}</p>;
  }

  // The store's 0.3.2 predates HBO Max and Disney+: their cards ask for an
  // update rather than offer a Connect the extension can't answer
  it('reads an extension without the service as outdated', async () => {
    sendMessage.mockImplementation((_id, _message, reply) =>
      queueMicrotask(() =>
        reply({
          installed: true,
          services: ['netflix', 'prime', 'bbc'],
          version: '0.3.2',
        }),
      ),
    );
    await act(async () => {
      render(
        <>
          <Card service="disney" />
          <Card service="hbomax" />
          <Card service="netflix" />
        </>,
      );
    });
    expect(screen.getByText('disney: outdated')).toBeTruthy();
    expect(screen.getByText('hbomax: outdated')).toBeTruthy();
    expect(screen.getByText('netflix: present')).toBeTruthy();
  });

  // 0.4.0 predates Disney+ and Paramount+ (both arrive in 0.5.0): their
  // cards ask a 0.4.0 install for an update, the rest connect
  it('reads a 0.4.0 extension as outdated for Disney+ and Paramount+', async () => {
    sendMessage.mockImplementation((_id, _message, reply) =>
      queueMicrotask(() =>
        reply({
          installed: true,
          services: ['netflix', 'prime', 'bbc', 'appletv', 'hbomax'],
          version: '0.4.0',
        }),
      ),
    );
    await act(async () => {
      render(
        <>
          <Card service="disney" />
          <Card service="paramount" />
          <Card service="hbomax" />
        </>,
      );
    });
    expect(screen.getByText('disney: outdated')).toBeTruthy();
    expect(screen.getByText('paramount: outdated')).toBeTruthy();
    expect(screen.getByText('hbomax: present')).toBeTruthy();
  });
});
