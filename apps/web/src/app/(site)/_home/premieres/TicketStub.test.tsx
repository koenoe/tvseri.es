// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import TicketStub from './TicketStub';

const dot = (container: HTMLElement) => container.querySelector('i');

describe('TicketStub', () => {
  it('tonight, the dot takes the kind’s colour: pink for a premiere', () => {
    const { container } = render(<TicketStub daysAway={0} tone="pink" />);
    expect(dot(container)?.className).toContain('bg-pink');
  });

  it('tonight, a finale’s dot is cyan, as its countdown was', () => {
    const { container } = render(<TicketStub daysAway={0} tone="cyan" />);
    expect(dot(container)?.className).toContain('bg-cyan');
    expect(dot(container)?.className).not.toContain('bg-pink');
  });
});
