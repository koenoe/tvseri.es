// @vitest-environment jsdom
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import type { Passkeys } from '@tvseri.es/schemas';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const actions = vi.hoisted(() => ({
  finishPasskeyAdd: vi.fn(),
  removePasskey: vi.fn(),
  renamePasskey: vi.fn(),
  startPasskeyAdd: vi.fn(),
}));
vi.mock('@/lib/passkeys/actions', () => actions);
const browser = vi.hoisted(() => ({
  startRegistration: vi.fn(),
  supportsWebAuthn: vi.fn(() => true),
}));
vi.mock('@simplewebauthn/browser', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@simplewebauthn/browser')>()),
  startRegistration: browser.startRegistration,
}));
vi.mock('@/components/passkeys/useWebAuthnSupport', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('@/components/passkeys/useWebAuthnSupport')
  >()),
  supportsWebAuthn: browser.supportsWebAuthn,
  useWebAuthnSupport: () => browser.supportsWebAuthn(),
}));
const { showToast } = vi.hoisted(() => ({ showToast: vi.fn() }));
vi.mock('@/components/ui/toast/showToast', () => ({ showToast }));
vi.mock('next/navigation', () => ({
  unstable_isUnrecognizedActionError: () => false,
  usePathname: () => '/settings/passkeys',
}));

const { WebAuthnError } = await import('@simplewebauthn/browser');
const { default: PasskeysCard } = await import('./PasskeysCard');

// jsdom has HTMLDialogElement but no showModal/close
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
});

const MAC = {
  createdAt: '2026-11-03T09:00:00.000Z',
  id: 'bWFj',
  lastUsedAt: null,
  name: 'Mac',
};
const IPHONE = {
  createdAt: '2026-10-03T18:20:00.000Z',
  id: 'aXBob25l',
  lastUsedAt: '2026-11-11T08:15:00.000Z',
  name: 'iPhone',
};
const TWO: Passkeys = { canAdd: true, offer: false, passkeys: [MAC, IPHONE] };
const PIXEL = { ...MAC, id: 'cGl4ZWw', name: 'Android phone' };

const ceremonyError = (name: string) =>
  new WebAuthnError({
    cause: new Error(name),
    code: 'ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY',
    message: name,
    name,
  });

beforeEach(() => {
  for (const action of Object.values(actions)) {
    action.mockReset();
  }
  actions.startPasskeyAdd.mockResolvedValue({
    data: { challenge: 'Y2g' },
    ok: true,
  });
  actions.finishPasskeyAdd.mockResolvedValue({
    data: { ...TWO, passkeys: [PIXEL, MAC, IPHONE] },
    ok: true,
  });
  browser.startRegistration.mockReset().mockResolvedValue({ id: 'cGl4ZWw' });
  browser.supportsWebAuthn.mockReturnValue(true);
  showToast.mockReset();
});

const names = () =>
  within(screen.getByRole('list', { name: 'Your passkeys' }))
    .getAllByRole('listitem')
    .map((item) => item.querySelector('b')?.textContent);

const addButton = () => screen.getByRole('button', { name: 'Add a passkey' });

describe('the list', () => {
  it('shows each passkey, newest first, and one never used says so', () => {
    render(<PasskeysCard initial={TWO} />);
    expect(names()).toEqual(['Mac', 'iPhone']);
    expect(screen.getByText(/Not used yet/)).toBeTruthy();
  });

  it('says there are none yet, and offers the add', () => {
    render(<PasskeysCard initial={{ ...TWO, passkeys: [] }} />);
    expect(screen.getByText('No passkeys yet')).toBeTruthy();
    expect(addButton()).toBeTruthy();
  });
});

describe('Add a passkey', () => {
  it('adds the browser’s new passkey to the top of the list', async () => {
    render(<PasskeysCard initial={TWO} />);
    await act(async () => fireEvent.click(addButton()));
    await waitFor(() =>
      expect(names()).toEqual(['Android phone', 'Mac', 'iPhone']),
    );
    expect(actions.finishPasskeyAdd).toHaveBeenCalledWith({ id: 'cGl4ZWw' });
    expect(showToast).toHaveBeenCalledWith({ title: 'Passkey added' });
  });

  it('says nothing when the member cancels the browser’s sheet', async () => {
    browser.startRegistration.mockRejectedValue(
      ceremonyError('NotAllowedError'),
    );
    render(<PasskeysCard initial={TWO} />);
    fireEvent.click(addButton());
    await waitFor(() => expect(browser.startRegistration).toHaveBeenCalled());
    await waitFor(() =>
      expect(addButton().getAttribute('aria-busy')).not.toBe('true'),
    );
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(/Couldn’t/)).toBeNull();
    expect(names()).toEqual(['Mac', 'iPhone']);
  });

  it.each([
    [
      'the device has one (InvalidStateError)',
      () =>
        browser.startRegistration.mockRejectedValue(
          ceremonyError('InvalidStateError'),
        ),
    ],
    [
      'the API knows it (409)',
      () =>
        actions.finishPasskeyAdd.mockResolvedValue({
          error: 'already-added',
          ok: false,
        }),
    ],
  ])('says this device has one already when %s', async (_, arrange) => {
    arrange();
    render(<PasskeysCard initial={TWO} />);
    await act(async () => fireEvent.click(addButton()));
    expect(
      await screen.findByText(
        'This device already has a passkey for your account.',
      ),
    ).toBeTruthy();
  });

  it('says a plain line on any other failure', async () => {
    actions.startPasskeyAdd.mockResolvedValue({ error: 'failed', ok: false });
    render(<PasskeysCard initial={TWO} />);
    await act(async () => fireEvent.click(addButton()));
    expect(
      await screen.findByText('Couldn’t add the passkey. Try again.'),
    ).toBeTruthy();
  });

  it('asks for a fresh sign-in, back here, when the last one isn’t recent', async () => {
    actions.startPasskeyAdd.mockResolvedValue({
      error: 'reauth-required',
      ok: false,
    });
    render(<PasskeysCard initial={TWO} />);
    await act(async () => fireEvent.click(addButton()));
    expect(
      await screen.findByText(
        'For your security, adding a passkey needs a recent sign-in.',
      ),
    ).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'Sign in again' }).getAttribute('href'),
    ).toBe('/api/auth/login?returnTo=%2Fsettings%2Fpasskeys&fresh=1');
  });

  it('explains instead of offering it where the browser can’t make passkeys', () => {
    browser.supportsWebAuthn.mockReturnValue(false);
    render(<PasskeysCard initial={TWO} />);
    expect(screen.queryByRole('button', { name: 'Add a passkey' })).toBeNull();
    expect(
      screen.getByText(
        'This browser can’t make passkeys. Add one on your phone or computer.',
      ),
    ).toBeTruthy();
  });

  it('is off at the limit, and says why', () => {
    render(<PasskeysCard initial={{ ...TWO, canAdd: false }} />);
    const button = addButton();
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(button.getAttribute('aria-describedby')).toBeTruthy();
    expect(
      document.getElementById(String(button.getAttribute('aria-describedby')))
        ?.textContent,
    ).toBe(
      'You have 10 passkeys, the most an account can have. Remove one to add another.',
    );
    fireEvent.click(button);
    expect(actions.startPasskeyAdd).not.toHaveBeenCalled();
  });
});

/** Enter in the field: its form's submit */
const submit = (field: HTMLInputElement) => {
  const form = field.closest('form');
  if (!form) {
    throw new Error('the field has no form');
  }
  fireEvent.submit(form);
};

describe('Rename', () => {
  const startRename = () => {
    render(<PasskeysCard initial={TWO} />);
    fireEvent.click(screen.getByRole('button', { name: 'Rename Mac' }));
    return screen.getByRole('textbox', { name: 'Name' }) as HTMLInputElement;
  };

  it('saves the new name in place and hands focus back to its Rename', async () => {
    actions.renamePasskey.mockResolvedValue({
      data: { ...TWO, passkeys: [{ ...MAC, name: 'Work Mac' }, IPHONE] },
      ok: true,
    });
    const field = startRename();
    expect(document.activeElement).toBe(field);
    expect(field.value).toBe('Mac');
    fireEvent.change(field, { target: { value: 'Work Mac' } });
    await act(async () => submit(field));
    expect(actions.renamePasskey).toHaveBeenCalledWith('bWFj', 'Work Mac');
    expect(names()).toEqual(['Work Mac', 'iPhone']);
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Rename Work Mac' }),
    );
    expect(showToast).toHaveBeenCalledWith({ title: 'Passkey renamed' });
  });

  it('refuses an empty name beside the field, sending nothing', async () => {
    const field = startRename();
    fireEvent.change(field, { target: { value: '  ' } });
    await act(async () => submit(field));
    expect(field.getAttribute('aria-invalid')).toBe('true');
    expect(
      document.getElementById(String(field.getAttribute('aria-describedby')))
        ?.textContent,
    ).toBe('Give the passkey a name.');
    expect(actions.renamePasskey).not.toHaveBeenCalled();
  });

  it('cancels on Escape, focus back on its Rename', () => {
    const field = startRename();
    fireEvent.keyDown(field, { key: 'Escape' });
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Rename Mac' }),
    );
  });
});

describe('Remove', () => {
  it('asks first, then takes it off the list', async () => {
    actions.removePasskey.mockResolvedValue({
      data: { ...TWO, passkeys: [IPHONE] },
      ok: true,
    });
    render(<PasskeysCard initial={TWO} />);
    fireEvent.click(screen.getByRole('button', { name: 'Remove Mac' }));
    const dialog = screen.getByRole('dialog', { name: 'Remove Mac?' });
    await act(async () =>
      fireEvent.click(
        within(dialog).getByRole('button', { name: 'Remove passkey' }),
      ),
    );
    expect(actions.removePasskey).toHaveBeenCalledWith('bWFj');
    expect(names()).toEqual(['iPhone']);
    expect(showToast).toHaveBeenCalledWith({ title: 'Passkey removed' });
  });

  it.each([
    ['Add a passkey', true],
    ['the card where the browser can’t make passkeys', false],
  ])('hands focus to %s once the row is gone', async (_, supported) => {
    browser.supportsWebAuthn.mockReturnValue(supported);
    actions.removePasskey.mockResolvedValue({
      data: { ...TWO, passkeys: [IPHONE] },
      ok: true,
    });
    const { container } = render(<PasskeysCard initial={TWO} />);
    fireEvent.click(screen.getByRole('button', { name: 'Remove Mac' }));
    const dialog = screen.getByRole('dialog', { name: 'Remove Mac?' });
    await act(async () =>
      fireEvent.click(
        within(dialog).getByRole('button', { name: 'Remove passkey' }),
      ),
    );
    const target = supported ? addButton() : container.firstElementChild;
    await waitFor(() => expect(document.activeElement).toBe(target));
  });

  it('keeps it when the removal fails, saying so in the dialog', async () => {
    actions.removePasskey.mockResolvedValue({ error: 'failed', ok: false });
    render(<PasskeysCard initial={TWO} />);
    fireEvent.click(screen.getByRole('button', { name: 'Remove Mac' }));
    const dialog = screen.getByRole('dialog', { name: 'Remove Mac?' });
    await act(async () =>
      fireEvent.click(
        within(dialog).getByRole('button', { name: 'Remove passkey' }),
      ),
    );
    expect(within(dialog).getByRole('alert').textContent).toBe(
      'Couldn’t remove the passkey. Try again.',
    );
    expect(names()).toEqual(['Mac', 'iPhone']);
  });
});
