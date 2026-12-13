import { describe, expect, it } from 'vitest';

import {
  CONNECTION_SIGN_IN,
  COOKIE_SIGN_IN_SERVICES,
} from './connection-sign-in';
import { connectionStorageRead } from './connection-storage-read';

describe('the storage read', () => {
  it('is handed over for a service whose sign-in is in its storage, with the table’s own inputs', () => {
    const read = connectionStorageRead('disney');
    expect(read?.arguments).toEqual({
      clientId: CONNECTION_SIGN_IN.disney.storage?.clientId,
      renewal: CONNECTION_SIGN_IN.disney.storage?.renewal,
    });
    // An async function's body taking its arguments by name, answering as text
    expect(
      read?.script.startsWith('const renew = async (clientId, renewal) => {'),
    ).toBe(true);
    expect(
      read?.script.endsWith(
        '\n};\nreturn JSON.stringify(await renew(clientId, renewal));',
      ),
    ).toBe(true);
  });

  it('is none for a service read from its cookies', () => {
    for (const id of COOKIE_SIGN_IN_SERVICES) {
      expect(connectionStorageRead(id), id).toBeNull();
    }
  });
});
