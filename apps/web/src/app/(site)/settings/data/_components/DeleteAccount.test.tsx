// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';

import DeleteAccount from './DeleteAccount';

const deleteAccount = vi.fn();
vi.mock('../actions', () => ({
  deleteAccount: (...args: unknown[]) => deleteAccount(...args),
}));

// jsdom has HTMLDialogElement but no showModal/close; close fires its
// event as a browser's does (the dialog hands focus back on it)
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
});
beforeEach(() => {
  deleteAccount.mockReset();
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(new Response(null))),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** Opens the dialog and types the username */
function typeName() {
  render(<DeleteAccount episodes={3} username="someone" />);
  fireEvent.click(screen.getByRole('button', { name: 'Delete account' }));
  const field = screen.getByRole('textbox', {
    name: 'Type someone to confirm',
  });
  fireEvent.change(field, { target: { value: 'someone' } });
  return field;
}

it('sends the deletion once, however often Enter is pressed while it runs', async () => {
  let answer: (value: unknown) => void = () => undefined;
  deleteAccount.mockReturnValue(
    new Promise((resolve) => {
      answer = resolve;
    }),
  );
  const field = typeName();
  await act(async () => {
    fireEvent.keyDown(field, { key: 'Enter' });
    fireEvent.keyDown(field, { key: 'Enter' });
  });
  await act(async () => {
    fireEvent.keyDown(field, { key: 'Enter' });
  });
  expect(deleteAccount).toHaveBeenCalledOnce();
  await act(async () => answer({ error: 'failed', ok: false }));
  // a failed try can be sent again
  await act(async () => {
    fireEvent.keyDown(field, { key: 'Enter' });
  });
  expect(deleteAccount).toHaveBeenCalledTimes(2);
});

it('hands focus to the notice once the account is deleted: the dialog and its trigger are gone', async () => {
  deleteAccount.mockResolvedValue({ data: undefined, ok: true });
  const field = typeName();
  await act(async () => {
    fireEvent.keyDown(field, { key: 'Enter' });
  });
  expect(document.activeElement).toBe(screen.getByText('Account deleted'));
});
