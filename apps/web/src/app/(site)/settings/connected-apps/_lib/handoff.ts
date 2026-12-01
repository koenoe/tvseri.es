import type { LinkFailure, RequestState } from '@/lib/extension/extension';

/**
 * The pairing between the row and the extension's popup, decided as pure
 * steps (`usePairing` owns the timers). The extension's `request-state`
 * answer, through its one adapter (`readRequestState`), says what it does
 * with the code it was handed: the row follows, so neither side ever needs
 * a manual cancel.
 */

/** The extension holds the code: what it is doing with it */
export type Held =
  | Readonly<{ kind: 'closed' | 'continue' | 'open' | 'sending' }>
  /** Why it failed; null for a reason this site doesn't know */
  | Readonly<{ kind: 'failed'; reason: LinkFailure | null }>;

export type HandoffStep =
  /** Still with the extension: say so; the server is read only now and then */
  | Readonly<{ held: Held; sawOpen: boolean; step: 'hold' }>
  /** It let the code go for good: back to Connect, with a line */
  | Readonly<{ revoke: boolean; step: 'end'; why: 'declined' | 'replaced' }>
  /** It linked, or let go, or can't say: read the server (`now`, or at the poll's pace) */
  | Readonly<{ now: boolean; step: 'check' }>;

/**
 * The next step from the extension's answer. `sawOpen`: it has reported its
 * popup open for this code, so a later `waiting` means the popup closed
 * (builds up to 0.5.2 never say `open`, so their `waiting` is Continue).
 * `held`: the last answer was a hold, so its letting go is read at once.
 */
export function handoffStep(
  answer: RequestState | null,
  sawOpen: boolean,
  held: boolean,
): HandoffStep {
  switch (answer?.state) {
    case 'waiting':
      return {
        held: { kind: sawOpen ? 'closed' : 'continue' },
        sawOpen,
        step: 'hold',
      };
    case 'open':
      return { held: { kind: 'open' }, sawOpen: true, step: 'hold' };
    case 'sending':
      return { held: { kind: 'sending' }, sawOpen, step: 'hold' };
    case 'failed':
      return {
        held: { kind: 'failed', reason: answer.reason },
        sawOpen,
        step: 'hold',
      };
    case 'declined':
      return { revoke: true, step: 'end', why: 'declined' };
    // minting the newer code already revoked this one: a DELETE now would
    // revoke the newer
    case 'replaced':
      return { revoke: false, step: 'end', why: 'replaced' };
    case 'linked':
      return { now: true, step: 'check' };
    default:
      return { now: held, step: 'check' };
  }
}

/**
 * What the pairing offers beside Cancel: the same code again, its popup
 * opened on it (`reopen`), the same code after a failed read (`retry`, Try
 * again), or a new code (`renew`)
 */
export type HandoffAction = 'renew' | 'reopen' | 'retry' | null;

export type HandoffNote = Readonly<{
  action: HandoffAction;
  /** Cancel waits: the session is on its way, half a link can't be cancelled */
  holdCancel: boolean;
  line: string;
  /** The pending ring beside the title */
  pending: boolean;
  title: string;
}>;

type Named = Readonly<{ name: string; site: string }>;

const note = (
  title: string,
  line: string,
  action: HandoffAction = null,
): HandoffNote => ({
  action,
  holdCancel: false,
  line,
  pending: false,
  title,
});

/** Pressed again in the popup: the code is still the extension's */
const AGAIN = 'then press Continue in the extension again. The code stays.';
/** The API kept the code: Try again hands it over again */
const SAME_CODE = 'Try again in a moment: the same code goes to the extension.';

/**
 * Why a link failed, in the row's words: each reason with what to do, the
 * code kept wherever the API keeps it (only `bad-code` spends it). A
 * failure closes the popup, so the way back to it is always offered. The
 * popup's own words are `linkFailureText`.
 */
const failedNote = (
  reason: LinkFailure | null,
  { name, site }: Named,
): HandoffNote => {
  switch (reason) {
    case null:
      return note(
        `The extension couldn’t link ${name}`,
        'Open it and press Continue in the extension again. The code stays.',
        'reopen',
      );
    case 'signed-out':
      return note(
        `${name} says this browser isn’t signed in`,
        `Sign in on ${site}, ${AGAIN}`,
        'reopen',
      );
    case 'site-not-loaded':
      return note(
        `${name} didn’t load`,
        `Open ${site} in this browser, ${AGAIN}`,
        'reopen',
      );
    case 'no-profile':
      return note(
        `Pick a profile on ${name}`,
        `On ${site}, pick one, ${AGAIN}`,
        'reopen',
      );
    case 'test-read-failed':
      return note(`${name} didn’t answer the check`, SAME_CODE, 'retry');
    case 'unavailable':
      return note('tvseri.es couldn’t be reached', SAME_CODE, 'retry');
    case 'rate-limited':
      return note('Too many tries', `Wait a few minutes, ${AGAIN}`, 'reopen');
    case 'bad-code':
      return note(
        'That code isn’t valid any more',
        'Get a new code: it goes to the extension by itself.',
        'renew',
      );
  }
};

/** The block under the code while the extension holds it */
export function handoffNote(
  held: Held,
  service: Named,
  code: string,
): HandoffNote {
  switch (held.kind) {
    case 'open':
      return note(
        'Continue in the extension',
        `Its popup is open, top right of Chrome. Code ${code}.`,
      );
    case 'continue':
      // An older build can't say whether its popup shows: the way to open it
      return note(
        'Continue in the extension',
        `In its popup, top right of Chrome. Code ${code}.`,
        'reopen',
      );
    case 'closed':
      return note(
        'The extension closed before you pressed Continue',
        'Your code is still waiting in it.',
        'reopen',
      );
    case 'sending':
      return {
        ...note(
          `Linking ${service.name}…`,
          `The extension is sending your ${service.name} session.`,
        ),
        holdCancel: true,
        pending: true,
      };
    case 'failed':
      return failedNote(held.reason, service);
  }
}

/** Why the code left without the row's Cancel: said once, above Connect */
export type Ended = Readonly<
  { why: 'declined' } | { by?: string; why: 'replaced' }
>;

export function endedLine(ended: Ended): string {
  if (ended.why === 'declined') {
    return 'Cancelled in the extension.';
  }
  const by = ended.by ? `${ended.by}’s request` : 'Another request';
  return `${by} took its place in the extension. Press Connect to try again.`;
}
