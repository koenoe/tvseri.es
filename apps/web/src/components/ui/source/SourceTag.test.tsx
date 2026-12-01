// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import SourceTag, { SourceMark } from './SourceTag';

describe('SourceTag: the outline badge naming where a watch came from', () => {
  it('a member’s tag is plain: no link, nothing to press', () => {
    render(<SourceTag source="netflix-sync" />);
    expect(screen.getByText('Netflix sync')).toBeTruthy();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('the owner’s tag is a link that says where it goes', () => {
    render(
      <SourceTag
        href="/settings/connected-apps?app=netflix"
        source="netflix-sync"
      />,
    );
    const link = screen.getByRole('link', {
      name: 'Netflix sync: open Netflix in Connected apps',
    });
    expect(link.getAttribute('href')).toBe(
      '/settings/connected-apps?app=netflix',
    );
  });

  it('an import’s link names the last import (its Undo is there)', () => {
    render(<SourceTag href="/settings/import#last-import" source="csv" />);
    expect(
      screen.getByRole('link', { name: 'Imported CSV: open your last import' }),
    ).toBeTruthy();
  });

  it('is the label badge in caption type, its 14px logo 4px in', () => {
    render(<SourceTag source="plex" />);
    const tag = screen.getByText('Plex').parentElement as HTMLElement;
    expect(tag.className).toContain('border-white/20');
    expect(tag.className).toContain('pl-1');
    expect(tag.className).toContain('text-caption');
    expect(tag.className).not.toContain('text-meta');
    expect(tag.querySelector('img')?.getAttribute('width')).toBe('14');
  });
});

describe('SourceMark: the phone’s logo alone', () => {
  it('is named for assistive tech and as a tooltip, never a link', () => {
    render(<SourceMark source="plex" />);
    const mark = screen.getByRole('img', { name: 'Plex' });
    expect(mark.getAttribute('title')).toBe('Plex');
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('draws a glyph for an import', () => {
    render(<SourceMark source="csv" />);
    expect(screen.getByRole('img', { name: 'Imported CSV' })).toBeTruthy();
  });
});
