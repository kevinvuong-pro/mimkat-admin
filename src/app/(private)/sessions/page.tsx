'use client';

import { useQuery } from '@tanstack/react-query';
import { useMemo, useState, useEffect } from 'react';
import type { PaginationState } from '@tanstack/react-table';

import { Session } from '@/types';
import { Badge } from '@/components/ui/badge';
import { getSessions } from '@/services/sessions';
import { Skeleton } from '@/components/ui/skeleton';
import { useI18n } from '@/providers/i18n-provider';
import { Card, CardContent } from '@/components/ui/card';
import { formatDate } from '@/lib/formatting/formatters';
import { DataTable } from '@/components/data-table/data-table';
import { useDataTableInstance } from '@/hooks/use-data-table-instance';
import { SessionLocationMap } from '@/components/session-location/session-location-map';
import { DataTablePagination } from '@/components/data-table/data-table-pagination';
import { DataTableViewOptions } from '@/components/data-table/data-table-view-options';
import { getDeviceIcon, SessionActions, getSessionsColumns } from './_components/columns';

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
  const sessions = sessionsData?.items ?? EMPTY_SESSIONS;

  const table = useDataTableInstance({
    columns,
    pagination,
    data: sessions,
    manualPagination: true,
    getRowId: (row) => row.id,
    onPaginationChange: setPagination,
    pageCount: sessionsData?.meta.totalPages ?? 0,
  });

  return (
    <div className="@container/main flex max-w-full min-w-0 flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{t.sessions.title}</h1>
        <p className="text-muted-foreground mt-1 text-sm">{t.sessions.description}</p>
      </div>
      <Card className="max-w-full min-w-0">
        <CardContent className="flex max-w-full min-w-0 flex-col gap-4 px-4 sm:px-6">
          <div className="hidden items-center justify-end gap-2 md:flex">
            <DataTableViewOptions table={table} />
          </div>
          {isLoading ? (
            <div className="max-w-full min-w-0 space-y-4">
              {/* Mobile card skeleton */}
              <div className="divide-y rounded-md border md:hidden">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="space-y-2.5 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <Skeleton className="h-5 w-40" />
                      <Skeleton className="h-5 w-16" />
                    </div>
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-4 w-48" />
                  </div>
                ))}
              </div>
              {/* Desktop table skeleton */}
              <div className="hidden max-w-full overflow-x-auto rounded-md border md:block">
                <div className="min-w-[640px]">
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
              </div>
              {/* Pagination */}
              <div className="flex items-center justify-between gap-2">
                <Skeleton className="h-8 w-28" />
                <div className="flex items-center gap-2">
                  <Skeleton className="h-8 w-8" />
                  <Skeleton className="h-8 w-8" />
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Mobile card list */}
              <div className="divide-y rounded-md border md:hidden">
                {sessions.length > 0 ? (
                  sessions.map((session) => (
                    <div key={session.id} className="flex flex-col gap-2 p-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          {getDeviceIcon(session.deviceType)}
                          <span className="truncate text-sm font-medium">{session.deviceName}</span>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          {session.isCurrent ? (
                            <Badge variant="default">{t.sessions.current}</Badge>
                          ) : (
                            <Badge variant="outline">{t.sessions.active}</Badge>
                          )}
                          <SessionActions session={session} />
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                        <Badge variant="secondary" className="capitalize">
                          {session.deviceType}
                        </Badge>
                        <span className="text-muted-foreground font-mono">{session.ipAddress}</span>
                      </div>
                      <div className="text-muted-foreground flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <SessionLocationMap session={session} />
                        </div>
                        <span className="shrink-0">{formatDate(session.createdAt, locale)}</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-muted-foreground py-8 text-center text-sm">
                    {t.table.noResults}
                  </p>
                )}
              </div>

              {/* Desktop table */}
              <div className="hidden max-w-full overflow-x-auto rounded-md border md:block">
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
