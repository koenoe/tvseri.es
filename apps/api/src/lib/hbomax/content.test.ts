import { describe, expect, it } from 'vitest';
import { shapeOf } from './content';

describe('shapeOf', () => {
  it("names a row's keys and its links' keys, never their values", () => {
    const shape = shapeOf({
      data: [
        {
          attributes: { name: 'A title' },
          id: 'video-1',
          relationships: { edit: { data: { id: 'edit-1' } } },
          type: 'video',
        },
      ],
    });
    expect(shape).toBe(
      'row keys attributes,id,relationships,type; relationships edit; included none',
    );
    expect(shape).not.toMatch(/A title|video-1|edit-1/);
  });

  // The production log of 3 Dec 2026: episodes that link only their season
  it('reads an episode that links only its season as the log saw it', () => {
    const link = (id: string, type: string) => ({ data: { id, type } });
    expect(
      shapeOf({
        data: [
          {
            attributes: {},
            id: 'video-1',
            relationships: {
              creditGroups: { data: [] },
              edit: link('edit-1', 'edit'),
              images: { data: [] },
              ratingDescriptors: { data: [] },
              ratings: { data: [] },
              season: link('season-1', 'season'),
            },
            type: 'video',
          },
        ],
      }),
    ).toBe(
      'row keys attributes,id,relationships,type; relationships creditGroups,edit,images,ratingDescriptors,ratings,season; included none',
    );
  });

  it('names each type sent along with its links’ keys, never their ids', () => {
    const shape = shapeOf({
      data: [{ id: 'video-1' }],
      included: [
        { id: 'season-1', relationships: { show: {} }, type: 'season' },
        { id: 'season-2', relationships: {}, type: 'season' },
        { attributes: { name: 'A show' }, id: 'show-1', type: 'show' },
      ],
    });
    expect(shape).toBe(
      'row keys id; relationships none; included season (relationships show), show (relationships none)',
    );
    expect(shape).not.toMatch(/season-1|show-1|A show/);
  });

  it('says when the rows carry no links or there are no rows', () => {
    expect(shapeOf({ data: [{ id: 'video-1' }] })).toBe(
      'row keys id; relationships none; included none',
    );
    expect(shapeOf({ data: [] })).toBe('no rows');
    expect(shapeOf(null)).toBe('no rows');
  });
});
