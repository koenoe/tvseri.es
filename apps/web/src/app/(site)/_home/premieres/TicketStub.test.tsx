// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import TicketStub from './TicketStub';

const dot = (container: HTMLElement) => container.querySelector('i');

describe('TicketStub', () => {
  it('tonight, a pink dot stands in for the count', () => {
    const { container } = render(<TicketStub daysAway={0} />);
    expect(dot(container)?.className).toContain('bg-pink');
    expect(container.querySelector('b')).toBeNull();
  });
});
