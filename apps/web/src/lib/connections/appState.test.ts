import { describe, expect, it } from 'vitest';

import { appSurface, isLive, passDot, plexLook } from './appState';

describe('app states', () => {
  const calm = { need: false, running: false };

  it('dots Plex’s five as they were', () => {
    expect(
      (['broken', 'none', 'on', 'paused', 'wait'] as const).map((look) =>
        passDot(look, calm),
      ),
    ).toEqual(['none', 'none', 'receiving', 'paused', 'wait']);
  });

  it('adds unavailable: a dash, never live', () => {
    expect(passDot('unavailable', calm)).toBe('dash');
    expect(isLive('unavailable')).toBe(false);
  });
});

describe('plexLook', () => {
  it('draws a pause before the first scrobble as waiting: nothing has arrived', () => {
    const look = plexLook('paused', false);
    expect(look).toBe('wait');
    expect(appSurface(look)).toBe('available');
  });

  it('keeps a pause after data tinted, and every other state as it is', () => {
    expect(appSurface(plexLook('paused', true))).toBe('connected');
    expect(plexLook('on', true)).toBe('on');
    expect(plexLook('wait', false)).toBe('wait');
    expect(plexLook('broken', false)).toBe('broken');
    expect(plexLook('none', false)).toBe('none');
  });
});

describe('passDot', () => {
  const calm = { need: false, running: false } as const;

  it('marks a pass that needs the member, before anything else', () => {
    expect(passDot('none', { need: true, running: true })).toBe('need');
    expect(passDot('broken', { ...calm, need: true })).toBe('need');
  });

  it('marks a run under way', () => {
    expect(passDot('wait', { ...calm, running: true })).toBe('running');
    expect(passDot('on', { ...calm, running: true })).toBe('running');
  });

  it('marks the rest by the look, as the web’s line does', () => {
    expect(passDot('on', calm)).toBe('receiving');
    expect(passDot('wait', calm)).toBe('wait');
    expect(passDot('paused', calm)).toBe('paused');
    expect(passDot('none', calm)).toBe('none');
    expect(passDot('unavailable', calm)).toBe('dash');
  });
});
