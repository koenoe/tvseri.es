import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import generateUsername from '../generateUsername';
import { setupStatusOf } from './status';

/** Renames have stamped the username since the deploy of 13 Dec 2026 */
const AFTER = '2026-12-14T00:00:00.000Z';
const BEFORE = '2026-12-13T21:00:00.000Z';
const DAY = 86_400_000;
const NOTHING = { connected: false, shelves: [] };

type Member = Parameters<typeof setupStatusOf>[0];

const member = (overrides: Partial<Member> = {}): Member => ({
  createdAt: AFTER,
  username: 'calm-otter-412',
  ...overrides,
});

describe('setupStatusOf', () => {
  it('starts a new member at 0 of 5, open', () => {
    expect(setupStatusOf(member(), NOTHING)).toEqual({
      doneCount: 0,
      hidden: false,
      parts: {
        history: false,
        services: false,
        username: false,
        watched: false,
        watching: false,
      },
      welcomeSeen: false,
    });
  });

  // Owner decision 15 Dec: shown to every member without a connected app,
  // whatever their age, until they connect one or close its card
  it('hides once connected, and counts the connection as the history', () => {
    expect(
      setupStatusOf(member(), { ...NOTHING, connected: true }),
    ).toMatchObject({ hidden: true, parts: { history: true } });
  });

  // Owner rule 16 Dec: connected once is hidden for good, a disconnect too
  it('counts an app connected once as the history, with nothing connected now', () => {
    expect(setupStatusOf(member({ appConnectedAt: 1 }), NOTHING)).toEqual({
      doneCount: 1,
      hidden: true,
      parts: {
        history: true,
        services: false,
        username: false,
        watched: false,
        watching: false,
      },
      welcomeSeen: false,
    });
  });

  it('hides for good once dismissed', () => {
    expect(
      setupStatusOf(member({ welcomeDismissedAt: 1 }), NOTHING),
    ).toMatchObject({ hidden: true });
  });

  it('stays open for an old account, the welcome seen or not', () => {
    expect(
      setupStatusOf(
        member({ createdAt: '2025-01-01T00:00:00.000Z', welcomeSeenAt: 2 }),
        NOTHING,
      ),
    ).toMatchObject({ hidden: false, welcomeSeen: true });
  });

  it('counts picked services, watching and watched', () => {
    expect(
      setupStatusOf(
        member({
          watchProviders: [
            { id: 8, logo: '', logoPath: '/n.png', name: 'Netflix' },
          ],
        }),
        { ...NOTHING, shelves: ['watching', 'finished'] },
      ),
    ).toMatchObject({
      doneCount: 3,
      parts: { services: true, watched: true, watching: true },
    });
  });

  // Owner decision 16 Dec: each series counts once, by its shelf (`shelfPart`)
  describe('the watching and watched parts', () => {
    it('counts Up to date as watched only: "Seen it all" on a running series', () => {
      expect(
        setupStatusOf(member(), { ...NOTHING, shelves: ['up-to-date'] }).parts,
      ).toMatchObject({ watched: true, watching: false });
    });

    it('counts a season stop, which lands on Watching, as watching only', () => {
      expect(
        setupStatusOf(member(), { ...NOTHING, shelves: ['watching'] }).parts,
      ).toMatchObject({ watched: false, watching: true });
    });

    it('counts the watchlist as watching, and a stopped series as watched', () => {
      expect(
        setupStatusOf(member(), { ...NOTHING, shelves: ['watchlist'] }).parts,
      ).toMatchObject({ watched: false, watching: true });
      expect(
        setupStatusOf(member(), { ...NOTHING, shelves: ['stopped'] }).parts,
      ).toMatchObject({ watched: true, watching: false });
    });
  });

  describe('the username part', () => {
    it('is done once stamped', () => {
      expect(
        setupStatusOf(member({ usernameChosenAt: 1 }), NOTHING).parts.username,
      ).toBe(true);
    });

    // Renames weren't stamped before then: a handle of their own was chosen
    it('is done for an account from before renames were stamped that has its own handle', () => {
      expect(
        setupStatusOf(member({ createdAt: BEFORE, username: 'alice' }), NOTHING)
          .parts.username,
      ).toBe(true);
    });

    it('is not done for an older account that still has its generated handle', () => {
      expect(
        setupStatusOf(member({ createdAt: BEFORE }), NOTHING).parts.username,
      ).toBe(false);
    });

    // Only a rename gives a newer account its own handle, and a rename stamps
    it('is not done for a newer account without the stamp', () => {
      expect(
        setupStatusOf(member({ username: 'alice' }), NOTHING).parts.username,
      ).toBe(false);
    });

    // The bug: opening the welcome stamped `welcomeSeenAt`, which turned an
    // older member's done username step back to not done
    it('never turns back to not done when the welcome is seen or dismissed', () => {
      fc.assert(
        fc.property(
          fc.record({
            createdAt: fc
              .integer({
                max: Date.parse(AFTER) + 400 * DAY,
                min: Date.parse(BEFORE) - 400 * DAY,
              })
              .map((at) => new Date(at).toISOString()),
            username: fc.oneof(
              fc.constant(generateUsername()),
              fc.stringMatching(/^[a-z0-9-]{1,20}$/),
            ),
            usernameChosenAt: fc.option(fc.nat(), { nil: undefined }),
          }),
          fc.nat(),
          (user, at) => {
            const before = setupStatusOf(user, NOTHING).parts.username;
            const seen = { ...user, welcomeDismissedAt: at, welcomeSeenAt: at };
            expect(setupStatusOf(seen, NOTHING).parts.username).toBe(before);
          },
        ),
      );
    });

    it('reads every generated handle as generated', () => {
      fc.assert(
        fc.property(fc.integer(), () => {
          expect(
            setupStatusOf(member({ username: generateUsername() }), NOTHING)
              .parts.username,
          ).toBe(false);
        }),
      );
    });
  });
});
