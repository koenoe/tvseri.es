import {
  flexRender,
  type PaginationState,
  type SortingState,
  useTable,
} from '@tanstack/react-table';
import { type MouseEvent, memo, useCallback, useMemo } from 'react';

import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

import type { ApiColumnDef } from './table-features';
import { apiTableFeatures } from './table-features';
import { TableFrame } from './table-frame';
import { TablePagination } from './table-pagination';
import { useControlledTableState } from './use-controlled-table-state';

type ApiTableProps<TData extends object> = Readonly<{
  columns: ApiColumnDef<TData>[];
  data: ReadonlyArray<TData>;
  /** The line an empty table shows ("No endpoints found.") */
  emptyLabel: string;
  /** A row's requests, which its bar measures against the busiest row's */
  requestCountOf: (row: TData) => number;
  /** Makes every row open something: called with the row clicked */
  onRowClick?: (row: TData) => void;
  onPaginationChange: (pagination: PaginationState) => void;
  onSortingChange: (sorting: SortingState) => void;
  pagination: PaginationState;
  sorting: SortingState;
}>;

// A row-opening chevron column takes only the width of its icon
const cellClassOf = (columnId: string, base: string) =>
  columnId === 'chevron' ? `w-[1%] ${base}` : base;

/** The API pages' sortable, paged tables: endpoints and a dependency's operations */
function ApiTableComponent<TData extends object>({
  columns,
  data,
  emptyLabel,
  onPaginationChange,
  onRowClick,
  onSortingChange,
  pagination,
  requestCountOf,
  sorting,
}: ApiTableProps<TData>) {
  const maxRequestCount = useMemo(
    () => Math.max(...data.map(requestCountOf), 1),
    [data, requestCountOf],
  );

  const { handlePaginationChange, handleSortingChange } =
    useControlledTableState({
      onPaginationChange,
      onSortingChange,
      pagination,
      sorting,
    });

  const table = useTable({
    autoResetPageIndex: false,
    columns,
    data: data as TData[],
    features: apiTableFeatures,
    meta: { maxRequestCount },
    onPaginationChange: handlePaginationChange,
    onSortingChange: handleSortingChange,
    state: { pagination, sorting },
  });

  const rowCount = table.getFilteredRowModel().rows.length;

  const handleRowClick = useCallback(
    (event: MouseEvent<HTMLTableRowElement>) => {
      const id = event.currentTarget.dataset.row;
      if (id !== undefined) {
        onRowClick?.(table.getRow(id).original);
      }
    },
    [onRowClick, table],
  );
  const rowClassName = onRowClick ? 'cursor-pointer' : undefined;
  const rowClick = onRowClick ? handleRowClick : undefined;

  return (
    <TableFrame>
      <TableHeader>
        {table.getHeaderGroups().map((headerGroup) => (
          <TableRow className="hover:bg-transparent" key={headerGroup.id}>
            {headerGroup.headers.map((header) => (
              <TableHead
                className={cellClassOf(header.id, 'px-3')}
                key={header.id}
                style={{ width: header.getSize() }}
              >
                {header.isPlaceholder
                  ? null
                  : flexRender(
                      header.column.columnDef.header,
                      header.getContext(),
                    )}
              </TableHead>
            ))}
          </TableRow>
        ))}
      </TableHeader>
      <TableBody>
        {table.getRowModel().rows.length > 0 ? (
          table.getRowModel().rows.map((row) => (
            <TableRow
              className={rowClassName}
              data-row={onRowClick ? row.id : undefined}
              key={row.id}
              onClick={rowClick}
            >
              {row.getAllCells().map((cell) => (
                <TableCell
                  className={cellClassOf(cell.column.id, 'px-3 py-2')}
                  key={cell.id}
                  style={{ width: cell.column.getSize() }}
                >
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </TableCell>
              ))}
            </TableRow>
          ))
        ) : (
          <TableRow>
            <TableCell className="h-24 text-center" colSpan={columns.length}>
              {emptyLabel}
            </TableCell>
          </TableRow>
        )}
      </TableBody>
      <TablePagination
        colSpan={columns.length}
        pagination={pagination}
        rowCount={rowCount}
        table={table}
      />
    </TableFrame>
  );
}

ApiTableComponent.displayName = 'ApiTable';

// memo() drops the type parameter; the cast keeps it
export const ApiTable = memo(ApiTableComponent) as typeof ApiTableComponent;
