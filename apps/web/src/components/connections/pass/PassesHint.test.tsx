// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { atAddress } from '@/test/phoneWallet';
import PassesHint from './PassesHint';

describe('PassesHint', () => {
  it('takes the pass out of the address once the last one left', () => {
    atAddress('plex');
    const { rerender } = render(<PassesHint ids={['plex']} />);
    expect(window.location.search).toBe('?app=plex');
    rerender(<PassesHint ids={[]} />);
    expect(window.location.search).toBe('');
  });
});
