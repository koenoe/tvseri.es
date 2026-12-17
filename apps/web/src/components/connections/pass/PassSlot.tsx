'use client';

import type { AppConnectionCard, ConnectionService } from '@tvseri.es/schemas';

import Button from '@/components/ui/button/Button';
import type { PassView } from '@/lib/connections/passView';
import AppPill from '../AppPill';

/**
 * The head's right slot (`passes-spec` §1.1): Connect again where this
 * browser can link, else the Connected pill on a live pass, else nothing.
 * A sibling of the head's button, never inside it.
 */
export default function PassSlot({
  connect,
  onConnect,
  pending,
  pill,
  service,
  slot,
}: Readonly<{
  connect: string | null;
  onConnect: () => void;
  pending: boolean;
  pill: AppConnectionCard['pill'];
  service: ConnectionService;
  slot: PassView['slot'];
}>) {
  if (slot === 'connect' && connect) {
    return (
      <Button onClick={onConnect} pending={pending} size="sm" variant="primary">
        {connect}
      </Button>
    );
  }
  if (slot === 'pill' && pill) {
    return (
      <AppPill brand={service} variant={pill.tone}>
        {pill.word}
      </AppPill>
    );
  }
  return null;
}
