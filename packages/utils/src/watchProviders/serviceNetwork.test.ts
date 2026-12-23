import { describe, expect, it } from 'vitest';

import { isServiceNetwork } from './serviceNetwork';

describe('isServiceNetwork', () => {
  it.each([
    'Netflix',
    'Paramount+',
    'Peacock',
    'Apple TV',
    'Apple TV+',
    'Disney+',
    'HBO Max',
    'Prime Video',
    'Hulu',
    'Crunchyroll',
  ])('%s is a service', (network) => {
    expect(isServiceNetwork(network)).toBe(true);
  });

  it('takes the channels a service that syncs is the home of', () => {
    expect(isServiceNetwork('HBO')).toBe(true);
    expect(isServiceNetwork('BBC One')).toBe(true);
  });

  it.each([
    'CCTV-8',
    'Tencent Video',
    'Youku',
    'iQIYI International',
    'NBC',
    '',
  ])('"%s" is none', (network) => {
    expect(isServiceNetwork(network)).toBe(false);
  });

  it('reads the name whatever its case and spaces', () => {
    expect(isServiceNetwork(' netflix ')).toBe(true);
  });
});
