const IPV4 =
  /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
const HEXTET = /^[0-9a-f]{1,4}$/;

/** The four bytes of an IPv4 address as two hextets */
const ipv4Hextets = (address: string): number[] => {
  const [a = 0, b = 0, c = 0, d = 0] = address.split('.').map(Number);
  return [(a << 8) | b, (c << 8) | d];
};

/** The eight hextets of an IPv6 address, or undefined when it isn't one */
const ipv6Hextets = (address: string): number[] | undefined => {
  const halves = address.split('::');
  if (halves.length > 2) {
    return undefined;
  }
  const parse = (part: string, last: boolean): number[] | undefined => {
    if (!part) {
      return [];
    }
    const words = part.split(':');
    const tail = words.at(-1) ?? '';
    // A dotted IPv4 tail, only at the very end
    const dotted = last && IPV4.test(tail);
    const hex = dotted ? words.slice(0, -1) : words;
    if (!hex.every((word) => HEXTET.test(word))) {
      return undefined;
    }
    return [
      ...hex.map((word) => Number.parseInt(word, 16)),
      ...(dotted ? ipv4Hextets(tail) : []),
    ];
  };
  const [head = '', tail] = halves;
  const front = parse(head, tail === undefined);
  const back = parse(tail ?? '', true);
  if (!front || !back) {
    return undefined;
  }
  const missing = 8 - front.length - back.length;
  if (tail === undefined ? missing !== 0 : missing < 1) {
    return undefined;
  }
  return [...front, ...Array<number>(missing).fill(0), ...back];
};

/**
 * The network an address belongs to, for limits per network: an IPv4
 * address on its own, an IPv4-mapped IPv6 one as its IPv4, and any other
 * IPv6 address by its /48 (`2001:db8:85a3::/48`). A /64 is only one
 * connection's block, and a single home or server often holds a /56 (256
 * of them), so counting by /64 would hand one holder hundreds of quotas.
 * Undefined for anything that isn't an IP address.
 */
export const ipNetwork = (raw: string): string | undefined => {
  // A zone (`%eth0`) names the client's interface, not the client
  const address = raw.trim().toLowerCase().split('%')[0] ?? '';
  if (IPV4.test(address)) {
    return address;
  }
  const hextets = ipv6Hextets(address);
  if (!hextets) {
    return undefined;
  }
  const mapped =
    hextets.slice(0, 5).every((hextet) => hextet === 0) &&
    hextets[5] === 0xffff;
  if (mapped) {
    return hextets
      .slice(6)
      .flatMap((hextet) => [hextet >> 8, hextet & 0xff])
      .join('.');
  }
  return `${hextets
    .slice(0, 3)
    .map((hextet) => hextet.toString(16))
    .join(':')}::/48`;
};
