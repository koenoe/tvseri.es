import { describe, expect, it } from 'vitest';
import { NETFLIX } from '../../_lib/services/netflix';
import { endedLine, handoffNote, handoffStep } from './handoff';

describe('handoffStep: the extension’s word on the code it holds', () => {
  it('holds while the extension waits: Continue there, or closed once its popup was open', () => {
    expect(handoffStep({ state: 'waiting' }, false, false)).toEqual({
      held: { kind: 'continue' },
      sawOpen: false,
      step: 'hold',
    });
    expect(handoffStep({ state: 'open' }, false, true)).toEqual({
      held: { kind: 'open' },
      sawOpen: true,
      step: 'hold',
    });
    // only a build that reports `open` can say its popup closed
    expect(handoffStep({ state: 'waiting' }, true, true)).toEqual({
      held: { kind: 'closed' },
      sawOpen: true,
      step: 'hold',
    });
  });

  it('holds while the link is sent, and when it fails with the reason', () => {
    expect(handoffStep({ state: 'sending' }, true, true)).toMatchObject({
      held: { kind: 'sending' },
      step: 'hold',
    });
    expect(
      handoffStep({ reason: 'signed-out', state: 'failed' }, true, true),
    ).toMatchObject({
      held: { kind: 'failed', reason: 'signed-out' },
      step: 'hold',
    });
  });

  it('ends the pairing itself when the viewer cancels there, revoking the code', () => {
    expect(handoffStep({ state: 'declined' }, false, true)).toEqual({
      revoke: true,
      step: 'end',
      why: 'declined',
    });
  });

  it('ends without a revoke when a newer request took its place: minting that one killed this code', () => {
    expect(handoffStep({ state: 'replaced' }, false, true)).toEqual({
      revoke: false,
      step: 'end',
      why: 'replaced',
    });
  });

  it('reads the server at once when the extension linked or let go of a code it held', () => {
    expect(handoffStep({ state: 'linked' }, true, true)).toEqual({
      now: true,
      step: 'check',
    });
    expect(handoffStep({ state: 'gone' }, false, true)).toEqual({
      now: true,
      step: 'check',
    });
    // an older build that can't say, or nothing held yet: the poll's pace
    expect(handoffStep(null, false, false)).toEqual({
      now: false,
      step: 'check',
    });
  });
});

describe('handoffNote: what the row says while the extension holds the code', () => {
  it('says where to continue, with the code to compare', () => {
    expect(handoffNote({ kind: 'open' }, NETFLIX, '4829')).toEqual({
      action: null,
      holdCancel: false,
      line: 'Its popup is open, top right of Chrome. Code 4829.',
      pending: false,
      title: 'Continue in the extension',
    });
    expect(handoffNote({ kind: 'continue' }, NETFLIX, '4829')).toMatchObject({
      action: 'reopen',
      title: 'Continue in the extension',
    });
  });

  it('offers to open it again once its popup closed', () => {
    expect(handoffNote({ kind: 'closed' }, NETFLIX, '4829')).toEqual({
      action: 'reopen',
      holdCancel: false,
      line: 'Your code is still waiting in it.',
      pending: false,
      title: 'The extension closed before you pressed Continue',
    });
  });

  it('holds Cancel while the session is on its way, so neither side cancels half a link', () => {
    expect(handoffNote({ kind: 'sending' }, NETFLIX, '4829')).toEqual({
      action: null,
      holdCancel: true,
      line: 'The extension is sending your Netflix session.',
      pending: true,
      title: 'Linking Netflix…',
    });
  });

  it('says why it failed, the code kept where the API kept it', () => {
    expect(
      handoffNote({ kind: 'failed', reason: 'signed-out' }, NETFLIX, '4829'),
    ).toMatchObject({
      // a failure closes the popup: the way back to it
      action: 'reopen',
      line: 'Sign in on netflix.com, then press Continue in the extension again. The code stays.',
      title: 'Netflix says this browser isn’t signed in',
    });
    // a failed read leaves the code: Try again hands the same one over
    expect(
      handoffNote(
        { kind: 'failed', reason: 'test-read-failed' },
        NETFLIX,
        '4829',
      ),
    ).toMatchObject({
      action: 'retry',
      title: 'Netflix didn’t answer the check',
    });
    // a code the API refused is gone: a new one
    expect(
      handoffNote({ kind: 'failed', reason: 'bad-code' }, NETFLIX, '4829'),
    ).toMatchObject({ action: 'renew' });
  });

  it('says a failure it can’t name in general words, the code kept', () => {
    expect(
      handoffNote({ kind: 'failed', reason: null }, NETFLIX, '4829'),
    ).toEqual({
      action: 'reopen',
      holdCancel: false,
      line: 'Open it and press Continue in the extension again. The code stays.',
      pending: false,
      title: 'The extension couldn’t link Netflix',
    });
  });
});

describe('endedLine: why the code left by itself', () => {
  it('says who cancelled, or what took its place', () => {
    expect(endedLine({ why: 'declined' })).toBe('Cancelled in the extension.');
    expect(endedLine({ by: 'HBO Max', why: 'replaced' })).toBe(
      'HBO Max’s request took its place in the extension. Press Connect to try again.',
    );
    expect(endedLine({ why: 'replaced' })).toBe(
      'Another request took its place in the extension. Press Connect to try again.',
    );
  });
});
