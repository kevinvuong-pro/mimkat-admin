import type { Table } from '@tanstack/react-table';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';

import {
  Select,
  SelectItem,
  SelectValue,
  SelectContent,
  SelectTrigger,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/providers/i18n-provider';

interface DataTablePaginationProps<TData> {
  total?: number;
  table: Table<TData>;
  isFetching?: boolean;
  pageSizeOptions?: number[];
}

export function DataTablePagination<TData>({
  table,
  total,
  isFetching,
  pageSizeOptions = [10, 20, 50],
}: DataTablePaginationProps<TData>) {
  const { t } = useI18n();

  const page = table.getState().pagination.pageIndex + 1;
  const pageSize = table.getState().pagination.pageSize;
  const resolvedTotal = total ?? table.getFilteredRowModel().rows.length;
  const safeTotalPages = Math.max(1, table.getPageCount());
  const from = resolvedTotal === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, resolvedTotal);

  if (resolvedTotal === 0) return null;

  return (
    <div className="flex flex-col gap-3 border-t px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="text-muted-foreground flex items-center justify-between gap-3 text-xs sm:justify-start">
        <span className="tabular-nums">
          {t.accessControl.showingRange
            .replace('{from}', String(from))
            .replace('{to}', String(to))
            .replace('{total}', String(resolvedTotal))}
        </span>
        <div className="flex items-center gap-2">
          <span className="hidden sm:inline">{t.table.rowsPerPage}</span>
          <Select
            value={String(pageSize)}
            onValueChange={(value) => {
              table.setPageSize(Number(value));
            }}
          >
            <SelectTrigger size="sm" className="h-7 w-[4.25rem] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent side="top">
              {pageSizeOptions.map((size) => (
                <SelectItem key={size} value={String(size)}>
                  {size}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 sm:justify-end">
        <span className="text-muted-foreground text-xs font-medium tabular-nums">
          {t.table.pageOf
            .replace('{page}', String(page))
            .replace('{total}', String(safeTotalPages))}
        </span>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            size="icon-sm"
            variant="outline"
            aria-label={t.table.firstPage}
            className="hidden sm:inline-flex"
            onClick={() => table.setPageIndex(0)}
            disabled={!table.getCanPreviousPage() || isFetching}
          >
            <ChevronsLeft className="size-4" />
          </Button>
          <Button
            type="button"
            size="icon-sm"
            variant="outline"
            aria-label={t.table.previousPage}
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage() || isFetching}
          >
            <ChevronLeft className="size-4" />
          </Button>
          <Button
            type="button"
            size="icon-sm"
            variant="outline"
            aria-label={t.table.nextPage}
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage() || isFetching}
          >
            <ChevronRight className="size-4" />
          </Button>
          <Button
            type="button"
            size="icon-sm"
            variant="outline"
            aria-label={t.table.lastPage}
            className="hidden sm:inline-flex"
            disabled={!table.getCanNextPage() || isFetching}
            onClick={() => table.setPageIndex(safeTotalPages - 1)}
          >
            <ChevronsRight className="size-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
