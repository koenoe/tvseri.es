'use client';

import {
  type ConnectionService,
  type ConnectionStatus,
  type LinkCode,
  LinkCodeSchema,
} from '@tvseri.es/schemas';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, useTransition } from 'react';
import * as v from 'valibot';

import { showToast } from '@/components/ui/toast/showToast';
import { readAs } from '@/lib/api/readAs';
import { codeLifeLeft } from '@/lib/connections/codeLife';
import {
  type ServiceCardStatus,
  toCardStatus,
} from '@/lib/connections/serviceCard';
import { connectedService } from '@/lib/connections/services';
import {
  cancelLinkCode,
  type LinkFailure,
  linkFailureText,
  type RequestAnswer,
  readRequestState,
  sendLinkCode,
} from '@/lib/extension/extension';
import { readRuntime } from '@/lib/extension/runtime';
import { formatClock } from '@/lib/format/clock';
import { pad2 } from '@/lib/format/pad2';
import { appToggleId, oweAppFocus } from './appToggleId';
import { announceCodeMinted, onCodeMinted } from './codeMinted';
import { expectArrival } from './pass/arrival';
import { readStatus } from './readStatus';

const POLL_MS = 3000;
/**
 * How often it asks the extension instead, while that holds the code: a
 * local call, and the server can't have the link while the extension still
 * waits (it lets go of the request only once the link is saved)
 */
const ASK_MS = 1000;
/**
 * While the extension waits, the server is still read now and then: a code
 * typed into another browser's extension links without this one letting go
 */
const WAITING_READ_MS = 15_000;
const TICK_MS = 1000;
/** How long after a code's expiry the card looks for its link once more */
const LAST_LOOK_MS = 15_000;
const LINK_CODE_URL = '/api/connections/link-code';

const RetrySchema = v.object({ retryAt: v.number() });

/** A Sync now the API refused because a run of this service is under way */
const RUNNING = { running: true } as const;

/**
 * A code for this service only: it links nothing else. `sync`: a
 * manual-sync service's Sync now, whose link runs the sync from `since`,
 * refused within ten minutes of the last (`retryAt`: when it may) or while
 * a run is under way (`RUNNING`)
 */
const mintCode = async (
  service: ConnectionService,
  sync: Readonly<{ since: number | null }> | undefined,
): Promise<
  LinkCode | Readonly<{ retryAt: number }> | typeof RUNNING | null
> => {
  const response = await fetch(LINK_CODE_URL, {
    body: JSON.stringify({ service, ...(sync && { sync }) }),
    method: 'POST',
  }).catch(() => null);
  if (response?.status === 409) {
    return RUNNING;
  }
  if (response?.status === 429) {
    const retry = v.safeParse(
      RetrySchema,
      await response.json().catch(() => null),
    );
    return retry.success ? retry.output : null;
  }
  return response ? readAs(Promise.resolve(response), LinkCodeSchema) : null;
};

/** Where focus goes when the pairing's own controls leave */
const focusToggle = (service: ConnectionService) =>
  document.getElementById(appToggleId(service))?.focus();

/**
 * A link landing: its button takes focus, or (a row, no button while its
 * code was out) the pass that takes its place in the wallet does
 */
const focusLanded = (service: ConnectionService) => {
  const toggle = document.getElementById(appToggleId(service));
  if (toggle && toggle.tabIndex >= 0) {
    toggle.focus();
  } else {
    oweAppFocus(service);
  }
};

/**
 * Best effort: the code expires on its own within minutes anyway. Only this
 * code: another card's newer one stays live.
 */
const revokeCode = (code: string) => {
  fetch(LINK_CODE_URL, {
    body: JSON.stringify({ code }),
    method: 'DELETE',
  }).catch(() => undefined);
};

/**
 * A link that works: a signed-out link is still `connected`, so only a
 * session the service accepts ends the pairing.
 */
const isLanded = (
  status: ConnectionStatus | null,
): status is ConnectionStatus =>
  status?.connected === true && status.status === 'ok';

/**
 * A Sync now's link landed: its run is another than the one on screen when
 * it was pressed (`after`), read off the server's own clock
 */
const isSynced = (status: ConnectionStatus | null, after: number | null) =>
  isLanded(status) && status.sync !== null && status.sync.requestedAt !== after;

/** Why the extension couldn't link, as the popup says it; null when unsaid */
const failureText = (
  service: ConnectionService,
  reason: string | null,
): string | null => {
  const text: Readonly<Record<string, string>> = linkFailureText(
    connectedService(service),
  );
  return reason !== null && Object.hasOwn(text, reason)
    ? (text[reason as LinkFailure] ?? null)
    : null;
};

const clockOf = (remaining: number): string => {
  const minutes = Math.floor(remaining / 60_000);
  const seconds = Math.floor((remaining % 60_000) / 1000);
  return `${minutes}:${pad2(seconds)}`;
};

/** A code's time left: in words, and as the share of its life (the bar) */
export type Countdown = Readonly<{ left: number; text: string }>;

/**
 * The card's pairing: Connect mints a code and hands it to the extension,
 * which asks the viewer to confirm in its popup. The server's status is the
 * source of truth, read only when it can have changed (`askExtension`); the
 * extension's answer only adds why it failed (`notice`).
 * `linked` bridges until the server's status shows the link (`landed`),
 * then is let go, so a later sign-out the server reports is drawn as one.
 *
 * A manual-sync service's Sync now (`syncNow`) is the same hand-over, its
 * code minted to run the sync: the extension may run it without asking
 * (`syncing`, no code on the card), and it lands when the server shows a
 * new run. Should the extension ask for Continue, or the sync fail, the
 * code shows as a Connect's does.
 */
export default function usePairing(
  service: ConnectionService,
  extensionId: string | null,
  landed: boolean,
) {
  const router = useRouter();
  const [code, setCode] = useState<LinkCode | null>(null);
  const [linked, setLinked] = useState<ServiceCardStatus | null>(null);
  // Adjusted while rendering, not in an effect: no frame draws the stale link
  if (landed && linked !== null) {
    setLinked(null);
  }
  const [notice, setNotice] = useState<string | null>(null);
  // The extension has the code and waits for the viewer in its popup
  const [confirming, setConfirming] = useState(false);
  // A Sync now the extension runs without asking: no code to show
  const [quiet, setQuiet] = useState(false);
  // A Sync now's: the run on screen when it was pressed (null: none).
  // Undefined for a Connect
  const syncAfter = useRef<number | null | undefined>(undefined);
  const [now, setNow] = useState(() => Date.now());
  // When the code on screen was minted: its life runs from here
  const [mintedAt, setMintedAt] = useState(0);
  const [minting, startMinting] = useTransition();
  // The code the extension's answer belongs to: a stale answer is dropped
  const handedOver = useRef<string | null>(null);
  // The poll and the extension's answer can both be reading when the link
  // lands: only the first to see it lands it (one toast, refresh, focus)
  const landing = useRef(false);
  // When the server was last read, and whether the extension last said it
  // was waiting: its letting go is read at once
  const lastRead = useRef(0);
  // When the extension started waiting: the slow server read counts from here
  const waitedFrom = useRef(0);
  const waiting = useRef(false);
  // One question to the extension at a time (an answer can take 1.5s)
  const asking = useRef(false);

  const expired = code !== null && now >= code.expiresAt;
  const live = code !== null && !expired;

  /** The code leaves the card: Cancel, a cancel in the extension, another card's mint */
  const drop = useCallback(() => {
    handedOver.current = null;
    setCode(null);
    setNotice(null);
    setConfirming(false);
    setQuiet(false);
  }, []);

  const checkLink = useCallback(async () => {
    lastRead.current = Date.now();
    const found = await readStatus(service);
    const after = syncAfter.current;
    const connecting = after === undefined;
    const done = connecting ? isLanded(found) : isSynced(found, after);
    if (done && found && !landing.current) {
      landing.current = true;
      // The poll lands it: focus moves only if the pairing held it (its
      // controls leave now) or it was already lost
      const active = document.activeElement;
      const lost =
        !active ||
        active === document.body ||
        active.closest('[data-pairing]') !== null;
      // A Sync now's link is the one on screen: the refresh shows its run
      if (connecting) {
        setLinked(toCardStatus(found));
        // The refresh brings its pass: it rises to the wallet's front (s4)
        expectArrival(service, { open: false });
      }
      drop();
      router.refresh();
      if (lost) {
        focusLanded(service);
      }
      if (connecting) {
        showToast({ title: `${connectedService(service).name} connected` });
      }
    }
  }, [drop, router, service]);

  /**
   * While the extension holds the code, it is asked first. Still waiting:
   * nothing to read. Declined: as the card's own Cancel. Let go (linked,
   * or it can't say: no answer): the server is read, at once the first
   * time, else at the server's own pace.
   */
  const askExtension = useCallback(async () => {
    if (asking.current) {
      return;
    }
    const runtime = readRuntime();
    const held = handedOver.current;
    // No extension to ask any more reads as one that can't say
    let answer: RequestAnswer | null = null;
    if (extensionId && runtime && held) {
      asking.current = true;
      try {
        answer = await readRequestState(runtime, extensionId, held);
      } finally {
        asking.current = false;
      }
      if (handedOver.current !== held) {
        return;
      }
    }
    const state = answer?.state ?? null;
    // The last link with it failed: why, in the popup's words. A
    // Sync now that ran without asking now waits for Continue: the code shows
    if (answer?.phase === 'failed') {
      setQuiet(false);
      const why = failureText(service, answer.reason);
      if (why) {
        setNotice(why);
      }
    }
    const wasWaiting = waiting.current;
    waiting.current = state === 'waiting';
    if (state === 'waiting') {
      if (!wasWaiting) {
        waitedFrom.current = Date.now();
      } else if (
        Date.now() - Math.max(lastRead.current, waitedFrom.current) >=
        WAITING_READ_MS
      ) {
        checkLink();
      }
      return;
    }
    if (state === 'declined' && held) {
      // Nothing is left to cancel by hand
      drop();
      revokeCode(held);
      showToast({ title: 'Cancelled in the extension' });
      return;
    }
    if (wasWaiting || Date.now() - lastRead.current >= POLL_MS) {
      checkLink();
    }
  }, [checkLink, drop, extensionId, service]);

  // Timers are a subscription to the clock, the API and the tab's
  // visibility: an effect is the way. A tab shown again checks at once
  useEffect(() => {
    if (!live) {
      return;
    }
    const check = confirming ? askExtension : checkLink;
    const tick = setInterval(() => {
      if (!document.hidden) {
        setNow(Date.now());
      }
    }, TICK_MS);
    const poll = setInterval(
      () => {
        if (!document.hidden) {
          check();
        }
      },
      confirming ? ASK_MS : POLL_MS,
    );
    const onShow = () => {
      if (!document.hidden) {
        setNow(Date.now());
        check();
      }
    };
    document.addEventListener('visibilitychange', onShow);
    return () => {
      clearInterval(tick);
      clearInterval(poll);
      document.removeEventListener('visibilitychange', onShow);
    };
  }, [askExtension, checkLink, confirming, live]);

  // While a code is on the card. Another card's mint revoked it (one per
  // viewer): the API already dropped it, and focus is on that card. Past its
  // expiry, one last look: a link spent as the code ran out is saved just
  // after the poll stopped
  useEffect(() => {
    if (code === null) {
      return;
    }
    const stopHearing = onCodeMinted((minted) => {
      if (minted !== service) {
        drop();
      }
    });
    const lastLook = setTimeout(
      checkLink,
      code.expiresAt + LAST_LOOK_MS - Date.now(),
    );
    return () => {
      stopHearing();
      clearTimeout(lastLook);
    };
  }, [checkLink, code, drop, service]);

  const handOver = async (minted: string) => {
    const runtime = readRuntime();
    if (!extensionId || !runtime) {
      setQuiet(false);
      return;
    }
    handedOver.current = minted;
    const type = syncAfter.current === undefined ? 'link' : 'sync';
    const reply = await sendLinkCode(
      runtime,
      extensionId,
      minted,
      service,
      type,
    );
    if (handedOver.current !== minted) {
      return;
    }
    // A sync goes without asking only once the extension says so
    if (!reply || reply.ok || reply.reason !== 'syncing') {
      setQuiet(false);
    }
    if (!reply) {
      return;
    }
    if (reply.ok) {
      // Don't wait for the next poll
      checkLink();
      return;
    }
    if (reply.reason === 'pending-consent' || reply.reason === 'syncing') {
      setConfirming(true);
      return;
    }
    setNotice(linkFailureText(connectedService(service))[reply.reason]);
  };

  /** A new code, handed to the extension: Connect's, or (`sync`) Sync now's */
  const begin = (
    sync?: Readonly<{ after: number | null; since: number | null }>,
  ) =>
    startMinting(async () => {
      landing.current = false;
      syncAfter.current = sync?.after;
      const minted = await mintCode(service, sync && { since: sync.since });
      if (minted && 'running' in minted) {
        // Its run is newer than the card: the refresh draws it syncing
        showToast({ title: 'A sync is already running.' });
        router.refresh();
        return;
      }
      if (minted && 'retryAt' in minted) {
        showToast({
          title: `${connectedService(service).name} synced a moment ago. Sync again at ${formatClock(minted.retryAt)}.`,
        });
        return;
      }
      if (!minted) {
        showToast({ title: 'Couldn’t get a code. Try again.', tone: 'error' });
        return;
      }
      announceCodeMinted(service);
      const at = Date.now();
      setNow(at);
      setMintedAt(at);
      setNotice(null);
      setConfirming(false);
      // A sync may run without asking: no code on the card until the
      // extension says it asks
      setQuiet(sync !== undefined);
      setCode(minted);
      // Not awaited: the extension may take seconds, and the code is on
      // screen meanwhile
      handOver(minted.code);
    });

  const connect = () => begin();

  /**
   * A manual-sync service's Sync now. `since`: the first sync's How far
   * back; `after`: the run on screen now, so the next one is known
   */
  const syncNow = (since: number | null, after: number | null) =>
    begin({ after, since });

  const cancel = () => {
    // The extension drops what it holds, so its popup doesn't ask later
    const held = handedOver.current;
    const runtime = readRuntime();
    if (held && extensionId && runtime) {
      cancelLinkCode(runtime, extensionId, held);
    }
    drop();
    if (code) {
      revokeCode(code.code);
    }
    // Cancel leaves with the code: the card's toggle holds focus
    focusToggle(service);
  };

  /**
   * The popup closed before the viewer decided: the same code again, and
   * the extension opens its popup again
   */
  const reopen = () => {
    if (code) {
      handOver(code.code);
    }
  };

  /** After Disconnect: the link the poll saw is gone. */
  const forget = () => setLinked(null);

  const countdown: Countdown = code
    ? {
        left: codeLifeLeft(now, mintedAt, code.expiresAt),
        text: clockOf(Math.max(0, code.expiresAt - now)),
      }
    : { left: 0, text: '' };
  const shown = quiet ? null : (code?.code ?? null);
  return {
    cancel,
    code: shown,
    // An expired code has nothing left to confirm: the card offers a new one
    confirming: confirming && !expired,
    connect,
    countdown,
    expired,
    forget,
    linked,
    minting,
    notice,
    reopen,
    // A Sync now on its way through the extension, no code on the card
    syncing: quiet && live,
    syncNow,
  };
}
