// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { DataCard } from '../../_components/DataCard';
import { DeleteSkeleton } from './DataSkeletons';

afterEach(cleanup);

describe('the Your data cards’ New badge', () => {
  it('stays off the Delete account card', () => {
    render(<DeleteSkeleton />);

    expect(screen.queryByText('New')).toBeNull();
  });

  it('shows only on a card that asks for it', () => {
    render(
      <DataCard dot="bg-white/75" isNew title="Export">
        rows
      </DataCard>,
    );

    expect(screen.getByText('New')).not.toBeNull();
  });
});
