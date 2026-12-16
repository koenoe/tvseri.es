import { describe, expect, it } from 'vitest';

import { browserDevice, browserFactsFrom } from '../extension/browserSupport';
import {
  applyWelcomeStep,
  navigatorFacts,
  welcomeStepScript,
} from './welcomeStep';

const stamp = (search: string, device: 'chromium' | 'computer' | 'phone') => {
  const attributes = new Map<string, string>();
  applyWelcomeStep(
    { setAttribute: (name, value) => void attributes.set(name, value) },
    search,
    device,
  );
  return attributes;
};

const stepOf = (search: string) =>
  stamp(search, 'chromium').get('data-welcome-step');

const CHROME_MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const SAFARI_IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const FIREFOX_MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 14.5; rv:132.0) Gecko/20100101 Firefox/132.0';

describe('applyWelcomeStep', () => {
  it('stamps intro without a step, and each step for a deep link', () => {
    expect(stepOf('')).toBe('intro');
    expect(stepOf('?next=%2F')).toBe('intro');
    expect(stepOf('?step=services')).toBe('services');
    expect(stepOf('?step=watching&next=%2F')).toBe('watching');
    expect(stepOf('?next=%2F&step=watched')).toBe('watched');
    expect(stepOf('?step=username')).toBe('username');
    expect(stepOf('?step=history')).toBe('history');
  });

  it('is the intro for a step it doesn’t know', () => {
    expect(stepOf('?step=bogus')).toBe('intro');
    expect(stepOf('?step=servicesx')).toBe('intro');
  });

  it('stamps the device the last step is drawn for', () => {
    expect(stamp('?step=history', 'phone').get('data-welcome-device')).toBe(
      'phone',
    );
  });
});

describe('navigatorFacts', () => {
  // The placeholder's device must be the one the server draws the step for
  it('reads the browser as the server reads its request', () => {
    const cases = [
      {
        brands: '"Chromium";v="131", "Google Chrome";v="131"',
        data: {
          brands: [{ brand: 'Chromium' }, { brand: 'Google Chrome' }],
          mobile: false,
        },
        mobile: '?0',
        userAgent: CHROME_MAC,
      },
      {
        brands: '"Chromium";v="131"',
        data: { brands: [{ brand: 'Chromium' }], mobile: true },
        mobile: '?1',
        userAgent: CHROME_MAC,
      },
      { userAgent: SAFARI_IPHONE },
      { userAgent: FIREFOX_MAC },
      { userAgent: CHROME_MAC },
    ] as const;
    for (const entry of cases) {
      const headers = new Headers({ 'user-agent': entry.userAgent });
      if ('brands' in entry) {
        headers.set('sec-ch-ua', entry.brands);
        headers.set('sec-ch-ua-mobile', entry.mobile);
      }
      const onClient = navigatorFacts({
        userAgent: entry.userAgent,
        userAgentData: 'data' in entry ? entry.data : undefined,
      });
      expect(browserDevice(onClient)).toBe(
        browserDevice(browserFactsFrom(headers)),
      );
    }
  });
});

describe('welcomeStepScript', () => {
  it('runs on its own and stamps the step and the device', () => {
    const attributes = new Map<string, string>();
    const run = new Function(
      'document',
      'location',
      'navigator',
      welcomeStepScript,
    );
    run(
      {
        documentElement: {
          setAttribute: (name: string, value: string) =>
            void attributes.set(name, value),
        },
      },
      { search: '?step=history' },
      { userAgent: SAFARI_IPHONE },
    );
    expect(attributes.get('data-welcome-step')).toBe('history');
    expect(attributes.get('data-welcome-device')).toBe('phone');
  });
});
