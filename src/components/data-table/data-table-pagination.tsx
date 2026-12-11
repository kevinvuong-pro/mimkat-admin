import type { Table } from '@tanstack/react-table';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';

import {
  Select,
  SelectItem,
  SelectValue,
  SelectContent,
  SelectTrigger,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/providers/i18n-provider';

interface DataTablePaginationProps<TData> {
  table: Table<TData>;
}

export function DataTablePagination<TData>({ table }: DataTablePaginationProps<TData>) {
  const { t } = useI18n();

  const totalCount = table.getFilteredRowModel().rows.length;
  const selectedCount = table.getFilteredSelectedRowModel().rows.length;

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 px-0 sm:px-4">
      <div className="text-muted-foreground hidden flex-1 text-sm lg:flex">
        {t.table.selectedRows
          .replace('{selected}', String(selectedCount))
          .replace('{total}', String(totalCount))}
      </div>
      <div className="flex w-full min-w-0 flex-wrap items-center justify-between gap-3 sm:gap-4 lg:w-fit">
        <div className="hidden items-center gap-2 sm:flex">
          <Label htmlFor="rows-per-page" className="text-sm font-medium">
            {t.table.rowsPerPage}
          </Label>
          <Select
            value={`${table.getState().pagination.pageSize}`}
            onValueChange={(value) => {
              table.setPageSize(Number(value));
            }}
          >
            <SelectTrigger size="sm" className="w-20" id="rows-per-page">
              <SelectValue placeholder={table.getState().pagination.pageSize} />
            </SelectTrigger>
            <SelectContent side="top">
              {[10, 20, 30, 40, 50].map((pageSize) => (
                <SelectItem key={pageSize} value={`${pageSize}`}>
                  {pageSize}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex w-fit shrink-0 items-center justify-center text-sm font-medium whitespace-nowrap tabular-nums">
          {t.table.pageOf
            .replace('{page}', String(table.getState().pagination.pageIndex + 1))
            .replace('{total}', String(Math.max(1, table.getPageCount())))}
        </div>
        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          <Button
            variant="outline"
            onClick={() => table.setPageIndex(0)}
            className="hidden h-8 w-8 p-0 lg:flex"
            disabled={!table.getCanPreviousPage()}
          >
            <span className="sr-only">{t.table.firstPage}</span>
            <ChevronsLeft />
          </Button>
          <Button
            size="icon"
            variant="outline"
            className="size-8"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
          >
            <span className="sr-only">{t.table.previousPage}</span>
            <ChevronLeft />
          </Button>
          <Button
            size="icon"
            variant="outline"
            className="size-8"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
          >
            <span className="sr-only">{t.table.nextPage}</span>
            <ChevronRight />
          </Button>
          <Button
            size="icon"
            variant="outline"
            className="hidden size-8 lg:flex"
            disabled={!table.getCanNextPage()}
            onClick={() => table.setPageIndex(table.getPageCount() - 1)}
          >
            <span className="sr-only">{t.table.lastPage}</span>
            <ChevronsRight />
          </Button>
        </div>
      </div>
    </div>
  );
}
