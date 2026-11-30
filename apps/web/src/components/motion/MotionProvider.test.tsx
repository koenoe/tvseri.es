// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { MotionConfigContext } from 'motion/react';
import { useContext } from 'react';
import { describe, expect, it } from 'vitest';

import MotionProvider from './MotionProvider';

function ReducedMotion() {
  return <output>{useContext(MotionConfigContext).reducedMotion}</output>;
}

describe('MotionProvider', () => {
  // Motion's own default ignores prefers-reduced-motion: the menu panel
  // slid in for a reader who asked for none (7c6092f40)
  it('follows the reader’s reduced-motion setting for everything below', () => {
    const { container } = render(
      <MotionProvider>
        <ReducedMotion />
      </MotionProvider>,
    );

    expect(container.textContent).toBe('user');
  });
});
