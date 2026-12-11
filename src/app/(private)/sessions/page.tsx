'use client';

import { useQuery } from '@tanstack/react-query';
import { useMemo, useState, useEffect } from 'react';
import type { PaginationState } from '@tanstack/react-table';

import { Session } from '@/types';
import { getSessions } from '@/services/sessions';
import { Skeleton } from '@/components/ui/skeleton';
import { useI18n } from '@/providers/i18n-provider';
import { Card, CardContent } from '@/components/ui/card';
import { getSessionsColumns } from './_components/columns';
import { DataTable } from '@/components/data-table/data-table';
import { useDataTableInstance } from '@/hooks/use-data-table-instance';
import { DataTablePagination } from '@/components/data-table/data-table-pagination';
import { DataTableViewOptions } from '@/components/data-table/data-table-view-options';

const EMPTY_SESSIONS: Session[] = [];

export default function SessionsPage() {
  const { t, locale } = useI18n();

  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
  });

  const { isLoading, data: sessionsData } = useQuery({
    queryKey: ['sessions', pagination.pageIndex, pagination.pageSize],
    queryFn: () => getSessions({ limit: pagination.pageSize, page: pagination.pageIndex + 1 }),
  });

  useEffect(() => {
    const totalPages = sessionsData?.meta.totalPages;
    if (totalPages !== undefined && totalPages > 0 && pagination.pageIndex >= totalPages) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPagination((prev) => ({ ...prev, pageIndex: Math.max(0, totalPages - 1) }));
    }
  }, [sessionsData?.meta.totalPages, pagination.pageIndex]);

  const columns = useMemo(() => getSessionsColumns(t, locale), [t, locale]);

  const table = useDataTableInstance({
    columns,
    pagination,
    manualPagination: true,
    getRowId: (row) => row.id,
    onPaginationChange: setPagination,
    data: sessionsData?.items ?? EMPTY_SESSIONS,
    pageCount: sessionsData?.meta.totalPages ?? 0,
  });

  return (
    <div className="@container/main flex max-w-full min-w-0 flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{t.sessions.title}</h1>
        <p className="text-muted-foreground mt-1 text-sm">{t.sessions.description}</p>
      </div>
      <Card className="max-w-full min-w-0">
        <CardContent className="flex max-w-full min-w-0 flex-col gap-4 overflow-x-auto px-4 sm:px-6">
          <div className="flex items-center justify-end gap-2">
            <DataTableViewOptions table={table} />
          </div>
          {isLoading ? (
            <div className="max-w-full min-w-0 space-y-4">
              <div className="max-w-full overflow-x-auto rounded-md border">
                {/* Table Header */}
                <div className="bg-muted/50 border-b p-4">
                  <div className="flex items-center gap-4">
                    <Skeleton className="h-9 w-12" />
                    <Skeleton className="h-9 w-32" />
                    <Skeleton className="h-9 w-24" />
                    <Skeleton className="h-9 w-28" />
                    <Skeleton className="h-9 flex-1" />
                    <Skeleton className="h-9 w-24" />
                    <Skeleton className="h-9 w-8" />
                  </div>
                </div>
                {/* Table Rows */}
                <div className="divide-y">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="p-4">
                      <div className="flex items-center gap-4">
                        <Skeleton className="h-8 w-12" />
                        <Skeleton className="h-8 w-32" />
                        <Skeleton className="h-8 w-24" />
                        <Skeleton className="h-8 w-28" />
                        <Skeleton className="h-8 flex-1" />
                        <Skeleton className="h-8 w-24" />
                        <Skeleton className="h-8 w-8" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              {/* Pagination */}
              <div className="flex items-center justify-between">
                <Skeleton className="h-9 w-40" />
                <div className="flex items-center gap-2">
                  <Skeleton className="h-9 w-24" />
                  <Skeleton className="h-9 w-20" />
                  <Skeleton className="h-9 w-16" />
                  <Skeleton className="h-9 w-16" />
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="max-w-full overflow-x-auto rounded-md border">
                <DataTable table={table} columns={columns} />
              </div>
              <DataTablePagination table={table} />
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
