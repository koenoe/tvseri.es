import type { PaginationState, SortingState } from '@tanstack/react-table';
import { memo } from 'react';

import { ApiTable } from '../table/api-table';
import { columns, type OperationStats } from './columns';

type OperationsTableProps = Readonly<{
  onPaginationChange: (pagination: PaginationState) => void;
  onSortingChange: (sorting: SortingState) => void;
  operations: ReadonlyArray<OperationStats>;
  pagination: PaginationState;
  sorting: SortingState;
}>;

const countOf = (operation: OperationStats) => operation.count;

const OperationsTable = memo(function OperationsTable({
  operations,
  ...state
}: OperationsTableProps) {
  return (
    <ApiTable
      columns={columns}
      data={operations}
      emptyLabel="No operations found."
      requestCountOf={countOf}
      {...state}
    />
  );
});

OperationsTable.displayName = 'OperationsTable';

export { OperationsTable };
