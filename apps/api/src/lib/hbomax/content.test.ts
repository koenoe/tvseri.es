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
      'row keys attributes,id,relationships,type; relationships edit',
    );
    expect(shape).not.toMatch(/A title|video-1|edit-1/);
  });

  it('says when the rows carry no links or there are no rows', () => {
    expect(shapeOf({ data: [{ id: 'video-1' }] })).toBe(
      'row keys id; relationships none',
    );
    expect(shapeOf({ data: [] })).toBe('no rows');
    expect(shapeOf(null)).toBe('no rows');
  });
});
