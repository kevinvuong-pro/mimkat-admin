'use client';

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

export interface PaginationBarProps {
  page: number;
  total: number;
  pageSize: number;
  totalPages: number;
  isFetching?: boolean;
  pageSizeOptions?: number[];
  onPageChange: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
}

export function PaginationBar({
  page,
  total,
  pageSize,
  isFetching,
  totalPages,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 20, 50],
}: PaginationBarProps) {
  const { t } = useI18n();

  const safeTotalPages = Math.max(1, totalPages);
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  if (total === 0) return null;

  return (
    <div className="flex flex-col gap-3 border-t px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="text-muted-foreground flex items-center justify-between gap-3 text-xs sm:justify-start">
        <span className="tabular-nums">
          {t.accessControl.showingRange
            .replace('{from}', String(from))
            .replace('{to}', String(to))
            .replace('{total}', String(total))}
        </span>
        {onPageSizeChange && (
          <div className="flex items-center gap-2">
            <span className="hidden sm:inline">{t.table.rowsPerPage}</span>
            <Select
              value={String(pageSize)}
              onValueChange={(value) => onPageSizeChange(Number(value))}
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
        )}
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
            onClick={() => onPageChange(1)}
            className="hidden sm:inline-flex"
            disabled={page <= 1 || isFetching}
          >
            <ChevronsLeft className="size-4" />
          </Button>
          <Button
            type="button"
            size="icon-sm"
            variant="outline"
            aria-label={t.table.previousPage}
            disabled={page <= 1 || isFetching}
            onClick={() => onPageChange(page - 1)}
          >
            <ChevronLeft className="size-4" />
          </Button>
          <Button
            type="button"
            size="icon-sm"
            variant="outline"
            aria-label={t.table.nextPage}
            onClick={() => onPageChange(page + 1)}
            disabled={page >= safeTotalPages || isFetching}
          >
            <ChevronRight className="size-4" />
          </Button>
          <Button
            type="button"
            size="icon-sm"
            variant="outline"
            aria-label={t.table.lastPage}
            className="hidden sm:inline-flex"
            onClick={() => onPageChange(safeTotalPages)}
            disabled={page >= safeTotalPages || isFetching}
          >
            <ChevronsRight className="size-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
