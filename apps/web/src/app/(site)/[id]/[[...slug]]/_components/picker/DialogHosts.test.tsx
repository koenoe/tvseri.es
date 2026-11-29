// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { DialogHost, dialogChunk } from './DialogHosts';

type Request = Readonly<{ what: string }>;

function Dialog({ request }: Readonly<{ request: Request | null }>) {
  return <p>{request ? `Open: ${request.what}` : 'Closed'}</p>;
}

const settle = () => act(() => new Promise((resolve) => setTimeout(resolve)));

describe('DialogHost', () => {
  it('a chunk that fails to load closes its request (the page stays) and loads again at the next opening', async () => {
    const importer = vi
      .fn<() => Promise<typeof Dialog>>()
      .mockRejectedValueOnce(new Error('ChunkLoadError'))
      .mockResolvedValue(Dialog);
    const close = vi.fn();
    const loader = dialogChunk(importer, close);
    const { rerender } = render(
      <DialogHost loader={loader} request={{ what: 'E05' }} />,
    );
    await settle();
    expect(screen.queryByText(/Open/)).toBeNull();
    // nothing on screen holds a request: the season line drops its ring
    expect(close).toHaveBeenCalledOnce();
    rerender(<DialogHost loader={loader} request={null} />);
    rerender(<DialogHost loader={loader} request={{ what: 'E06' }} />);
    await settle();
    expect(importer).toHaveBeenCalledTimes(2);
    expect(screen.getByText('Open: E06')).toBeTruthy();
  });

  it('stays mounted after closing, so the exit can play', async () => {
    const loader = dialogChunk(async () => Dialog, vi.fn());
    const { rerender } = render(<DialogHost loader={loader} request={null} />);
    expect(screen.queryByText(/Open|Closed/)).toBeNull();
    rerender(<DialogHost loader={loader} request={{ what: 'S03' }} />);
    await settle();
    expect(screen.getByText('Open: S03')).toBeTruthy();
    rerender(<DialogHost loader={loader} request={null} />);
    expect(screen.getByText('Closed')).toBeTruthy();
  });
});
