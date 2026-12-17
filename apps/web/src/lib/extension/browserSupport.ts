/**
 * The extension runs only in Chromium on a computer; phones and tablets
 * can't run it, even in Chrome. Decided on the server from the request's
 * headers, so the card's first paint is already right.
 */

export type BrowserSupport = 'supported' | 'unsupported';

export type BrowserFacts = Readonly<{
  userAgent: string;
  /** `Sec-CH-UA-Mobile`, where Chromium sends client hints */
  mobile?: boolean;
  /** `Sec-CH-UA` names Chromium: proof of it even under a reduced user agent */
  chromium?: boolean;
}>;

/** Where a browser stands for the extension: Chromium on a computer runs it */
export type BrowserDevice = 'chromium' | 'computer' | 'phone';

/**
 * A phone or a tablet (Chromium's mobile hint, else the user agent), another
 * computer browser, or Chromium on a computer. Self-contained, regexes
 * inline: the welcome's pre-paint script is its source (`welcomeStep.ts`).
 * An iPad asking for the desktop site sends Safari's Mac user agent: Safari
 * is turned down anyway, so it needs no rule of its own. The hint only ever
 * adds proof of Chromium: an odd brand list never turns Chrome down.
 */
export function browserDevice({
  chromium,
  mobile,
  userAgent,
}: BrowserFacts): BrowserDevice {
  if (
    mobile === true ||
    /Android|iPhone|iPad|iPod|Mobile|CriOS|FxiOS|EdgiOS|Silk|Kindle/.test(
      userAgent,
    )
  ) {
    return 'phone';
  }
  if (/Firefox\/|SamsungBrowser\//.test(userAgent)) {
    return 'computer';
  }
  return chromium || /Chrome\/|Chromium\//.test(userAgent)
    ? 'chromium'
    : 'computer';
}

export const supportOn = (device: BrowserDevice): BrowserSupport =>
  device === 'chromium' ? 'supported' : 'unsupported';

export const browserSupport = (facts: BrowserFacts): BrowserSupport =>
  supportOn(browserDevice(facts));

type HeaderReader = Readonly<{ get: (name: string) => string | null }>;

export function browserFactsFrom(headers: HeaderReader): BrowserFacts {
  const mobile = headers.get('sec-ch-ua-mobile');
  const brands = headers.get('sec-ch-ua');
  return {
    chromium: brands !== null && /"Chromium"/.test(brands),
    mobile: mobile === null ? undefined : mobile.trim() === '?1',
    userAgent: headers.get('user-agent') ?? '',
  };
}
