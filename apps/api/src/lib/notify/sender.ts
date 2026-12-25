import { IOS_BUNDLE_ID } from '@tvseri.es/constants';
import type { RegisterDevice } from '@tvseri.es/schemas';
import { type AppleKey, appleKeyFrom } from '@tvseri.es/utils/apple';
import { ApnsClient, ApnsError, Errors, Host, Notification } from 'apns2';
import { Resource } from 'sst';

import type { Device } from '@/lib/db/notifications';
import { logWarn } from '@/utils/logWarn';

import type { Message } from './plan';

/** `gone`: that phone has no app of ours any more */
type Sent = 'failed' | 'gone' | 'sent';

export type Sender = Readonly<{
  close: () => Promise<void>;
  send: (
    device: Device,
    message: Message,
    badge: number | undefined,
  ) => Promise<Sent>;
}>;

const HOSTS: Readonly<Record<RegisterDevice['environment'], Host>> = {
  production: Host.production,
  sandbox: Host.development,
};

/** Apple's word that a token is dead: anything else is ours or theirs to fix */
const GONE: ReadonlySet<string> = new Set([
  Errors.badDeviceToken,
  Errors.deviceTokenNotForTopic,
  Errors.unregistered,
  'ExpiredToken',
]);

const TIMEOUT_MS = 10_000;

/** What the app may do with it when it is held (its notification categories) */
const categoryOf = ({ favourite, kind }: Message['data']) =>
  favourite === undefined ? kind && 'message' : 'finished';

export const notificationOf = (
  token: string,
  { data, expiresAt, id, thread, words }: Message,
  badge: number | undefined,
) =>
  new Notification(token, {
    alert: words,
    badge,
    category: categoryOf(data),
    collapseId: id,
    data: { message: data },
    expiration: new Date(expiresAt),
    // The app's service extension adds the poster
    mutableContent: data.picture !== undefined,
    sound: 'default',
    threadId: thread,
  });

/**
 * Straight to Apple, its connections kept for one run and closed with it:
 * one held longer would be dead after the Lambda slept.
 */
const appleSender = (key: AppleKey): Sender => {
  const clients = new Map<Device['environment'], ApnsClient>();
  const clientOf = (environment: Device['environment']) => {
    const client =
      clients.get(environment) ??
      new ApnsClient({
        defaultTopic: IOS_BUNDLE_ID,
        host: HOSTS[environment],
        keyId: key.keyId,
        requestTimeout: TIMEOUT_MS,
        signingKey: key.privateKey,
        team: key.teamId,
      });
    clients.set(environment, client);
    return client;
  };
  return {
    close: async () => {
      await Promise.all([...clients.values()].map((client) => client.close()));
    },
    send: async ({ environment, token }, message, badge) => {
      try {
        await clientOf(environment).send(notificationOf(token, message, badge));
        return 'sent';
      } catch (error) {
        const reason = error instanceof ApnsError ? error.reason : null;
        if (reason && GONE.has(reason)) {
          return 'gone';
        }
        // Never the token: it is the member's phone
        logWarn('PUSH NOT SENT', reason ?? error);
        return 'failed';
      }
    },
  };
};

/** Nothing until the owner's push key is set: the clock then does nothing */
export const createSender = (): Sender | null => {
  const key = appleKeyFrom({
    keyId: Resource.ApplePushKeyId.value,
    privateKeyBase64: Resource.ApplePushPrivateKeyBase64.value,
  });
  return key ? appleSender(key) : null;
};
