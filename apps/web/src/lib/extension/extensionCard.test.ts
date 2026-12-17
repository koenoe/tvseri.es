import { CONNECTION_SERVICES } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { extensionCardState } from './extensionCard';

const ALL = [...CONNECTION_SERVICES];

const found = (
  services: ReadonlyArray<string>,
  syncs: ReadonlyArray<string> = ['disney'],
) => ({
  found: { id: 'ext', services, syncs, version: '0.5.6' },
  state: 'answered' as const,
});

describe('extensionCardState', () => {
  it('waits while the ping is out', () => {
    expect(extensionCardState({ state: 'checking' })).toEqual({
      kind: 'checking',
    });
  });

  it('is the computer card in a browser that can’t run it', () => {
    expect(extensionCardState({ state: 'unsupported' })).toEqual({
      kind: 'unsupported',
    });
  });

  it('is missing when nothing answered', () => {
    expect(extensionCardState({ found: null, state: 'answered' })).toEqual({
      kind: 'missing',
    });
  });

  it('is installed, with its version, when it takes every service', () => {
    expect(extensionCardState(found(ALL))).toEqual({
      kind: 'present',
      version: '0.5.6',
    });
  });

  it('is outdated for the first service it can’t take, in the page’s order', () => {
    const old = found(['netflix', 'prime', 'disney', 'paramount', 'bbc']);
    expect(extensionCardState(old)).toEqual({
      kind: 'outdated',
      service: 'hbomax',
      version: '0.5.6',
    });
    expect(extensionCardState(old, ['bbc', 'appletv', 'hbomax'])).toMatchObject(
      { service: 'appletv' },
    );
  });

  it('counts a manual-sync service it lists but can’t sync as outdated', () => {
    expect(extensionCardState(found(ALL, []))).toEqual({
      kind: 'outdated',
      service: 'disney',
      version: '0.5.6',
    });
  });

  it('asks only about the services given', () => {
    expect(extensionCardState(found(['netflix']), ['netflix'])).toEqual({
      kind: 'present',
      version: '0.5.6',
    });
  });
});
