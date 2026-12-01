import type { ConnectionService } from '@tvseri.es/schemas';

/**
 * A viewer holds one link code: a mint revokes the last (the API's pointer
 * swap). The card that minted says so here, and any other card holding a
 * code ends its pairing rather than polling a dead one.
 */
type Listener = (service: ConnectionService) => void;

const listeners = new Set<Listener>();

/** Hears every card's mint; the returned function stops listening */
export const onCodeMinted = (listener: Listener) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const announceCodeMinted = (service: ConnectionService) => {
  for (const listener of listeners) {
    listener(service);
  }
};
