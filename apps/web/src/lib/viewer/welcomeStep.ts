import {
  type BrowserDevice,
  type BrowserFacts,
  browserDevice,
} from '@/lib/extension/browserSupport';

/**
 * `data-welcome-step` on `<html>` for `/welcome`: the step `?step=` opens,
 * else `intro`, so the welcome's shell shows that step's placeholder
 * (`WelcomeSkeleton`) before the first paint; and `data-welcome-device`,
 * the server's rule on this browser (`browserDevice`), for the last step's
 * placeholder (its words and cards differ off Chromium on a computer). Only
 * the welcome's own document carries it (`welcomeStepScript`, in its page),
 * not every page's pre-paint script; a client navigation there sets it from
 * `RouteHints`. Self-contained: the script is this function's source
 * (`.toString()`).
 */
export function applyWelcomeStep(
  root: Pick<HTMLElement, 'setAttribute'>,
  search: string,
  device: BrowserDevice,
): void {
  const step =
    /[?&]step=(services|watching|watched|username|history)(?:&|$)/.exec(search);
  root.setAttribute('data-welcome-step', step ? (step[1] as string) : 'intro');
  root.setAttribute('data-welcome-device', device);
}

type NavigatorFacts = Readonly<{
  userAgent: string;
  /** Chromium's client hints, as the request's `Sec-CH-UA` headers carry them */
  userAgentData?: Readonly<{
    brands: ReadonlyArray<Readonly<{ brand: string }>>;
    mobile: boolean;
  }>;
}>;

/**
 * The browser's facts from `navigator`, as `browserFactsFrom` reads them from
 * the request. Self-contained, for the script.
 */
export function navigatorFacts(navigator: NavigatorFacts): BrowserFacts {
  const data = navigator.userAgentData;
  return {
    chromium: data
      ? data.brands.some((entry) => entry.brand === 'Chromium')
      : false,
    mobile: data ? data.mobile : undefined,
    userAgent: navigator.userAgent,
  };
}

export const welcomeStepScript = `(${applyWelcomeStep})(document.documentElement,location.search,(${browserDevice})((${navigatorFacts})(navigator)))`;
