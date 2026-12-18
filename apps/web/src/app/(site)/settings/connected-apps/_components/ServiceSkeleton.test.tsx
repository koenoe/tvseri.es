// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import Wallet from '@/components/connections/pass/Wallet';
import { phoneWallet } from '@/test/phoneWallet';
import ServiceSkeleton from './ServiceSkeleton';

vi.mock('next/navigation', async () =>
  (await import('@/test/phoneWallet')).navigation(),
);

phoneWallet();

describe('ServiceSkeleton', () => {
  // The stack is a grid: a box around the ghost would take the pass's place
  // in it, a row of its own, and leave the ghost no height
  it('puts no box between the stack and a pass’s ghost', () => {
    const { container } = render(
      <Wallet ids={['netflix', 'bbc']}>
        <ServiceSkeleton pass service="netflix" />
        <ServiceSkeleton pass service="bbc" />
      </Wallet>,
    );
    const places = [...container.querySelectorAll('[data-wallet-pass]')];
    expect(places).toHaveLength(2);
    for (const place of places) {
      expect(place.closest('[inert]')?.className).toBe('contents');
    }
  });
});
