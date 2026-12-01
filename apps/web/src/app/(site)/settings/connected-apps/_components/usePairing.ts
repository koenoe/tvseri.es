'use client';

import {
  type ConnectionService,
  type ConnectionStatus,
  type LinkCode,
  LinkCodeSchema,
} from '@tvseri.es/schemas';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, useTransition } from 'react';

import { showToast } from '@/components/ui/toast/showToast';
import {
  cancelLinkCode,
  linkFailureText,
  type RequestState,
  readRequestState,
  readRuntime,
  sendLinkCode,
} from '@/lib/extension/extension';
import { pad2 } from '@/lib/format/pad2';
import { connectedService } from '../../_lib/services';
import { codeLifeLeft } from '../_lib/codeLife';
import { type Ended, type Held, handoffStep } from '../_lib/handoff';
import { type ServiceCardStatus, toCardStatus } from '../_lib/serviceCard';
import { appToggleId } from './AppsAccordion';
import { announceCodeMinted, onCodeMinted } from './codeMinted';
import { readAs, readStatus } from './readStatus';

/** How often the card asks the server whether the link has landed */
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

/** A code for this service only: it links nothing else */
const mintCode = (service: ConnectionService) =>
  readAs(
    fetch(LINK_CODE_URL, {
      body: JSON.stringify({ service }),
      method: 'POST',
    }),
    LinkCodeSchema,
  );

/** Where focus goes when the pairing's own controls leave */
const focusToggle = (service: ConnectionService) =>
  document.getElementById(appToggleId(service))?.focus();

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

/** One answer like the last needs no new render */
const sameHeld = (a: Held | null, b: Held) =>
  a?.kind === b.kind &&
  (a.kind !== 'failed' || b.kind !== 'failed' || a.reason === b.reason);

/**
 * The extension drops what it holds, so its popup doesn't ask later;
 * `expired`, so the popup says why
 */
const tellCancelled = (
  extensionId: string | null,
  code: string | null,
  expired = false,
) => {
  const runtime = readRuntime();
  if (code && extensionId && runtime) {
    cancelLinkCode(runtime, extensionId, code, expired);
  }
};

/**
 * A link that works: a signed-out link is still `connected`, so only a
 * session the service accepts ends the pairing.
 */
const isLanded = (
  status: ConnectionStatus | null,
): status is ConnectionStatus =>
  status?.connected === true && status.status === 'ok';

const countdownOf = (remaining: number): string => {
  const minutes = Math.floor(remaining / 60_000);
  const seconds = Math.floor((remaining % 60_000) / 1000);
  return `${minutes}:${pad2(seconds)}`;
};

/** A code's time left: in words, and as the share of its life (the bar) */
export type Countdown = Readonly<{ left: number; text: string }>;

/**
 * The row's pairing: Connect mints a code and hands it to the extension,
 * which asks the viewer to confirm in its popup. The server's status is the
 * source of truth for a link, read only when it can have changed
 * (`askExtension`). What the extension does with the code (`held`: its
 * popup open or closed, the link on its way, why it failed) is drawn as it
 * says it (`handoffStep`); when it lets the code go for good (cancelled
 * there, or a newer request took its place) the row goes back to Connect
 * by itself and says why (`ended`). An older build's reason it couldn't
 * link comes with its reply (`notice`).
 * `linked` bridges until the server's status shows the link (`landed`),
 * then is let go, so a later sign-out the server reports is drawn as one.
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
  // What the extension does with the code; null until it has it
  const [held, setHeld] = useState<Held | null>(null);
  // Why the last code left without the row's Cancel
  const [ended, setEnded] = useState<Ended | null>(null);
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
  // It said its popup showed this code: a later `waiting` means it closed
  const sawOpen = useRef(false);
  // One question to the extension at a time (an answer can take 1.5s)
  const asking = useRef(false);

  const expired = code !== null && now >= code.expiresAt;
  const live = code !== null && !expired;
  // The extension holds the code: it is asked each second, not the server
  const holding = held !== null;

  /** The code leaves the row: Cancel, the extension letting go, another row's mint */
  const drop = useCallback(() => {
    handedOver.current = null;
    waiting.current = false;
    setCode(null);
    setNotice(null);
    setHeld(null);
  }, []);

  const checkLink = useCallback(async () => {
    lastRead.current = Date.now();
    const found = await readStatus(service);
    if (isLanded(found) && !landing.current) {
      landing.current = true;
      // The poll lands it: focus moves only if the pairing held it (its
      // controls leave now) or it was already lost
      const active = document.activeElement;
      const lost =
        !active ||
        active === document.body ||
        active.closest('[data-pairing]') !== null;
      setLinked(toCardStatus(found));
      drop();
      router.refresh();
      if (lost) {
        focusToggle(service);
      }
      showToast({ title: `${connectedService(service).name} connected` });
    }
  }, [drop, router, service]);

  /**
   * While the extension holds the code, it is asked first (`handoffStep`).
   * Holding it: drawn as it says, the server read only now and then. Let go
   * for good (cancelled there, replaced): back to Connect by itself, the
   * code revoked unless a newer one already killed it. Linked, let go or
   * can't say (an older build): the server is read, at once when it had
   * held the code, else at the server's own pace.
   */
  const askExtension = useCallback(async () => {
    if (asking.current) {
      return;
    }
    const runtime = readRuntime();
    const handed = handedOver.current;
    // No extension to ask any more reads as one that can't say
    let answer: RequestState | null = null;
    if (extensionId && runtime && handed) {
      asking.current = true;
      try {
        answer = await readRequestState(runtime, extensionId, handed);
      } finally {
        asking.current = false;
      }
      if (handedOver.current !== handed) {
        return;
      }
    }
    const wasWaiting = waiting.current;
    const next = handoffStep(answer, sawOpen.current, wasWaiting);
    waiting.current = next.step === 'hold';
    if (next.step === 'hold') {
      sawOpen.current = next.sawOpen;
      setHeld((now) => (sameHeld(now, next.held) ? now : next.held));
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
    if (next.step === 'end') {
      drop();
      if (next.revoke && handed) {
        revokeCode(handed);
      }
      setEnded({ why: next.why });
      return;
    }
    if (next.now || Date.now() - lastRead.current >= POLL_MS) {
      checkLink();
    }
  }, [checkLink, drop, extensionId]);

  // Timers are a subscription to the clock, the API and the tab's
  // visibility: an effect is the way. A tab shown again checks at once
  useEffect(() => {
    if (!live) {
      return;
    }
    const check = holding ? askExtension : checkLink;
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
      holding ? ASK_MS : POLL_MS,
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
  }, [askExtension, checkLink, holding, live]);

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
        setEnded({ by: connectedService(minted).name, why: 'replaced' });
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

  // Its expiry, passed on: an open popup drops the dead code rather than
  // fail on Continue. Nothing to revoke: the code is gone
  useEffect(() => {
    if (expired) {
      tellCancelled(extensionId, handedOver.current, true);
    }
  }, [expired, extensionId]);

  const handOver = async (minted: string) => {
    const runtime = readRuntime();
    if (!extensionId || !runtime) {
      return;
    }
    if (handedOver.current !== minted) {
      sawOpen.current = false;
    }
    handedOver.current = minted;
    const reply = await sendLinkCode(runtime, extensionId, minted, service);
    if (handedOver.current !== minted || !reply) {
      return;
    }
    if (reply.ok) {
      // Don't wait for the next poll
      checkLink();
      return;
    }
    if (reply.reason === 'pending-consent') {
      setHeld((now) => now ?? { kind: 'continue' });
      return;
    }
    setNotice(linkFailureText(connectedService(service))[reply.reason]);
  };

  const connect = () =>
    startMinting(async () => {
      landing.current = false;
      const minted = await mintCode(service);
      if (!minted) {
        showToast({ title: 'Couldn’t get a code. Try again.', tone: 'error' });
        return;
      }
      announceCodeMinted(service);
      const at = Date.now();
      setNow(at);
      setMintedAt(at);
      setNotice(null);
      setHeld(null);
      setEnded(null);
      setCode(minted);
      // Not awaited: the extension may take seconds, and the code is on
      // screen meanwhile
      handOver(minted.code);
    });

  const cancel = () => {
    tellCancelled(extensionId, handedOver.current);
    drop();
    if (code) {
      revokeCode(code.code);
    }
    // Cancel leaves with the code: the card's toggle holds focus
    focusToggle(service);
  };

  /**
   * The popup closed before the viewer decided, or a read failed: the same
   * code again, and the extension opens its popup again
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
        text: countdownOf(Math.max(0, code.expiresAt - now)),
      }
    : { left: 0, text: '' };
  return {
    cancel,
    code: code?.code ?? null,
    connect,
    countdown,
    ended,
    expired,
    forget,
    held,
    linked,
    minting,
    notice,
    reopen,
  };
}
