import type { CircleRow } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { circleGroups } from './circleGroups';

const row = (
  id: string,
  following: boolean,
  followsYou: boolean,
): CircleRow => ({
  following,
  followsYou,
  id,
  match: { level: null, sharedCount: 0, sharedShows: [] },
  username: id,
  watching: null,
});

/** Every way three people can follow, or be followed by, you: 4³ circles */
const RELATIONS = [
  [false, false],
  [false, true],
  [true, false],
  [true, true],
] as const;
const circles = RELATIONS.flatMap((a) =>
  RELATIONS.flatMap((b) =>
    RELATIONS.map((c) => {
      const rows = [a, b, c].map(([following, followsYou], index) =>
        row(`p${index}`, following, followsYou),
      );
      return {
        followers: rows.filter((each) => each.followsYou).reverse(),
        following: rows.filter((each) => each.following),
      };
    }),
  ),
);

describe('circleGroups', () => {
  it('has everyone you follow and everyone who follows you, each exactly once', () => {
    for (const circle of circles) {
      const shown = circleGroups(circle).flatMap((group) =>
        group.rows.map((each) => each.id),
      );
      const people = new Set(
        [...circle.following, ...circle.followers].map((each) => each.id),
      );
      expect(shown).toHaveLength(people.size);
      expect(new Set(shown)).toEqual(people);
    }
  });

  it('puts each person under the heading that is true of them, and no heading over nobody', () => {
    const relation = {
      both: { following: true, followsYou: true },
      followers: { following: false, followsYou: true },
      following: { following: true, followsYou: false },
    } as const;
    for (const circle of circles) {
      for (const { id, rows } of circleGroups(circle)) {
        expect(rows.length).toBeGreaterThan(0);
        for (const each of rows) {
          expect(each).toMatchObject(relation[id]);
        }
      }
    }
  });

  it('keeps each list’s order: closest taste first, newest follower first', () => {
    const groups = circleGroups({
      followers: [
        row('new', false, true),
        row('mara', true, true),
        row('old', false, true),
        row('juno', true, true),
      ],
      following: [
        row('juno', true, true),
        row('ivo', true, false),
        row('mara', true, true),
      ],
    });
    expect(
      groups.map(({ rows, title }) => [title, rows.map((each) => each.id)]),
    ).toEqual([
      ['You follow each other', ['juno', 'mara']],
      ['You follow', ['ivo']],
      ['Follows you', ['new', 'old']],
    ]);
  });
});
