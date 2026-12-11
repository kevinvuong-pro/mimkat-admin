'use client';

import { Monitor } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState, useEffect } from 'react';
import type { PaginationState } from '@tanstack/react-table';

import { Session } from '@/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { getSessions } from '@/services/sessions';
import { Skeleton } from '@/components/ui/skeleton';
import { useI18n } from '@/providers/i18n-provider';
import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { formatDate } from '@/lib/formatting/formatters';
import { DataTable } from '@/components/data-table/data-table';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { useDataTableInstance } from '@/hooks/use-data-table-instance';
import { DataTablePagination } from '@/components/data-table/data-table-pagination';
import { DataTableViewOptions } from '@/components/data-table/data-table-view-options';
import { SessionLocationMap } from '@/components/session-location/session-location-map';
import { getDeviceIcon, SessionActions, getSessionsColumns } from './_components/columns';

const EMPTY_SESSIONS: Session[] = [];

type DeviceFilter = 'all' | 'mobile' | 'tablet' | 'desktop';

export default function SessionsPage() {
  const { t, locale } = useI18n();

  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
  });
  const [deviceFilter, setDeviceFilter] = useState<DeviceFilter>('all');

  const {
    error,
    refetch,
    isLoading,
    data: sessionsData,
  } = useQuery({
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
  const currentSession = useMemo(() => sessions.find((s) => s.isCurrent) ?? null, [sessions]);

  const filteredSessions = useMemo(() => {
    if (deviceFilter === 'all') return sessions;
    return sessions.filter((s) => s.deviceType.toLowerCase() === deviceFilter);
  }, [deviceFilter, sessions]);

  const table = useDataTableInstance({
    columns,
    pagination,
    data: filteredSessions,
    manualPagination: true,
    getRowId: (row) => row.id,
    onPaginationChange: setPagination,
    pageCount: sessionsData?.meta.totalPages ?? 0,
  });

  const deviceFilters: { label: string; value: DeviceFilter }[] = [
    { value: 'all', label: t.shell.allDevices },
    { value: 'desktop', label: t.shell.desktop },
    { value: 'mobile', label: t.shell.mobile },
    { value: 'tablet', label: t.shell.tablet },
  ];

  const totalSessions = sessionsData?.meta.total;

  return (
    <div className="@container/main flex max-w-full min-w-0 flex-col gap-6">
      <PageHeader
        title={t.sessions.title}
        description={t.sessions.description}
        icon={<Monitor className="size-5" />}
        actions={
          totalSessions !== undefined ? (
            <Badge variant="secondary" className="h-7 px-2.5 text-xs tabular-nums">
              {t.shell.totalSessions.replace('{count}', String(totalSessions))}
            </Badge>
          ) : undefined
        }
      />

      {error ? (
        <ErrorState
          retryLabel={t.home.retry}
          onRetry={() => void refetch()}
          title={t.shell.sessionsLoadError}
          description={error instanceof Error ? error.message : undefined}
        />
      ) : (
        <>
          {!isLoading && currentSession && (
            <Card className="border-success/25 bg-success/[0.03] gap-0 py-0">
              <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="bg-success/12 text-success flex size-10 shrink-0 items-center justify-center rounded-xl">
                    {getDeviceIcon(currentSession.deviceType)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-semibold">
                        {currentSession.deviceName}
                      </span>
                      <Badge variant="success" className="h-5 px-1.5 text-[10px]">
                        {t.shell.currentDevice}
                      </Badge>
                    </div>
                    <div className="text-muted-foreground mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
                      <span className="font-mono">{currentSession.ipAddress}</span>
                      <SessionLocationMap session={currentSession} />
                      <span className="tabular-nums">
                        {formatDate(currentSession.createdAt, locale)}
                      </span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          <Card className="max-w-full min-w-0 gap-0 overflow-hidden py-0">
            <CardContent className="flex max-w-full min-w-0 flex-col gap-4 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="bg-muted inline-flex flex-wrap rounded-lg p-0.5">
                  {deviceFilters.map((filter) => (
                    <button
                      type="button"
                      key={filter.value}
                      onClick={() => setDeviceFilter(filter.value)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                        deviceFilter === filter.value
                          ? 'bg-background text-foreground shadow-xs'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {filter.label}
                    </button>
                  ))}
                </div>
                <div className="hidden items-center gap-2 md:flex">
                  <DataTableViewOptions table={table} />
                </div>
              </div>
              {isLoading ? (
                <div className="max-w-full min-w-0 space-y-4">
                  {/* Mobile card skeleton */}
                  <div className="divide-y rounded-lg border md:hidden">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <div key={i} className="space-y-2.5 p-4">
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
                  <div className="hidden max-w-full overflow-x-auto rounded-lg border md:block">
                    <div className="min-w-[640px]">
                      <div className="bg-muted/40 border-b px-4 py-3">
                        <div className="flex items-center gap-4">
                          <Skeleton className="h-4 w-28" />
                          <Skeleton className="h-4 w-20" />
                          <Skeleton className="h-4 w-24" />
                          <Skeleton className="h-4 flex-1" />
                          <Skeleton className="h-4 w-24" />
                          <Skeleton className="h-4 w-16" />
                        </div>
                      </div>
                      <div className="divide-y">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <div key={i} className="px-4 py-3">
                            <div className="flex items-center gap-4">
                              <Skeleton className="h-6 w-28" />
                              <Skeleton className="h-6 w-20" />
                              <Skeleton className="h-6 w-24" />
                              <Skeleton className="h-6 flex-1" />
                              <Skeleton className="h-6 w-24" />
                              <Skeleton className="h-6 w-16" />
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
                  <div className="divide-y rounded-lg border md:hidden">
                    {filteredSessions.length > 0 ? (
                      filteredSessions.map((session) => (
                        <div key={session.id} className="flex flex-col gap-2.5 p-4">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2.5">
                              <div className="bg-muted text-muted-foreground flex size-8 shrink-0 items-center justify-center rounded-lg">
                                {getDeviceIcon(session.deviceType)}
                              </div>
                              <span className="truncate text-sm font-medium">
                                {session.deviceName}
                              </span>
                            </div>
                            <div className="flex shrink-0 items-center gap-1.5">
                              {session.isCurrent ? (
                                <Badge variant="success">{t.sessions.current}</Badge>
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
                            <span className="text-muted-foreground font-mono">
                              {session.ipAddress}
                            </span>
                          </div>
                          <div className="text-muted-foreground flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="min-w-0">
                              <SessionLocationMap session={session} />
                            </div>
                            <span className="shrink-0 tabular-nums">
                              {formatDate(session.createdAt, locale)}
                            </span>
                          </div>
                        </div>
                      ))
                    ) : (
                      <EmptyState
                        title={t.table.noResults}
                        icon={<Monitor className="size-5" />}
                        action={
                          deviceFilter !== 'all' ? (
                            <Button
                              size="sm"
                              type="button"
                              variant="outline"
                              onClick={() => setDeviceFilter('all')}
                            >
                              {t.shell.clearFilters}
                            </Button>
                          ) : undefined
                        }
                      />
                    )}
                  </div>

                  {/* Desktop table */}
                  <div className="hidden max-w-full overflow-x-auto rounded-lg border md:block">
                    <DataTable table={table} columns={columns} />
                  </div>
                  <DataTablePagination table={table} />
                </>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
