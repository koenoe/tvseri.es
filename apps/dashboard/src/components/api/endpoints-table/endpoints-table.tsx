import { useNavigate } from '@tanstack/react-router';
import type { PaginationState, SortingState } from '@tanstack/react-table';
import type { EndpointMetrics } from '@tvseri.es/schemas';
import { memo, useCallback } from 'react';

import { ApiTable } from '../table/api-table';
import { columns } from './columns';

type EndpointsTableProps = Readonly<{
  endpoints: ReadonlyArray<EndpointMetrics>;
  onPaginationChange: (pagination: PaginationState) => void;
  onSortingChange: (sorting: SortingState) => void;
  pagination: PaginationState;
  sorting: SortingState;
}>;

const requestCountOf = (endpoint: EndpointMetrics) => endpoint.requestCount;

function EndpointsTableComponent({ endpoints, ...state }: EndpointsTableProps) {
  const navigate = useNavigate();

  const handleRowClick = useCallback(
    ({ endpoint }: EndpointMetrics) => {
      navigate({
        search: { endpoint },
        to: '/api/endpoints',
      });
    },
    [navigate],
  );

  return (
    <ApiTable
      columns={columns}
      data={endpoints}
      emptyLabel="No endpoints found."
      onRowClick={handleRowClick}
      requestCountOf={requestCountOf}
      {...state}
    />
  );
}

EndpointsTableComponent.displayName = 'EndpointsTable';

export const EndpointsTable = memo(EndpointsTableComponent);
