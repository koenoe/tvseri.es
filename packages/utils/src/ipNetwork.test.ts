import { describe, expect, it } from 'vitest';

import { ipNetwork } from './ipNetwork';

describe('ipNetwork', () => {
  it('keeps an IPv4 address on its own', () => {
    expect(ipNetwork('203.0.113.7')).toBe('203.0.113.7');
    expect(ipNetwork(' 203.0.113.8 ')).toBe('203.0.113.8');
  });

  it('groups an IPv6 address by its /48, however it is written', () => {
    const network = '2001:db8:85a3::/48';
    expect(ipNetwork('2001:db8:85a3::8a2e:370:7334')).toBe(network);
    expect(ipNetwork('2001:0DB8:85a3:0000:ffff::1:1')).toBe(network);
    expect(ipNetwork('2001:db8:85a3:ff00::1')).toBe(network);
    expect(ipNetwork('2001:db8:85a3:1:2:3:1.2.3.4')).toBe(network);
    expect(ipNetwork('fe80:db8:85a3::1%eth0')).toBe('fe80:db8:85a3::/48');
    expect(ipNetwork('2001:db8:85a4::1')).toBe('2001:db8:85a4::/48');
    expect(ipNetwork('::1')).toBe('0:0:0::/48');
  });

  it('reads an IPv4-mapped IPv6 address as IPv4', () => {
    expect(ipNetwork('::ffff:203.0.113.7')).toBe('203.0.113.7');
    expect(ipNetwork('::FFFF:cb00:7107')).toBe('203.0.113.7');
  });

  it('has no network for anything that is not an IP address', () => {
    for (const raw of [
      '',
      'unknown',
      '1::2::3',
      '1:2:3:4:5:6:7',
      '1:2:3:4:5:6:7:8:9',
      '1:2:3:4::5:6:7:8',
      'g::1',
      '12345::1',
      '256.1.1.1',
      '1.2.3',
      '01.2.3.4',
      '::ffff:1.2.3.256',
      '1.2.3.4::',
    ]) {
      expect(ipNetwork(raw), raw).toBeUndefined();
    }
  });
});
