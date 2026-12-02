// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import UndoImportButton from './UndoImportButton';

afterEach(cleanup);

it.each([
  ['idle', 'Undo import', false],
  ['undoing', 'Undoing…', true],
  // still running past three minutes: true now and once it lands
  ['slow', 'Taking a while · check back later', true],
] as const)('%s: “%s”', (undo, label, busy) => {
  render(<UndoImportButton onUndo={vi.fn()} undo={undo} />);
  const button = screen.getByRole('button', { name: label });
  expect(button.getAttribute('aria-busy') === 'true').toBe(busy);
});
