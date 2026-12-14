'use client';

import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import { useMemo, useState, useEffect } from 'react';
import { LogOut, Loader2, Monitor } from 'lucide-react';
import type { PaginationState } from '@tanstack/react-table';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { Session } from '@/types';
import {
  AlertDialog,
  AlertDialogTitle,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogContent,
  AlertDialogDescription,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useI18n } from '@/providers/i18n-provider';
import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { formatDate } from '@/lib/formatting/formatters';
import { clearTokens } from '@/lib/auth/auth-token-storage';
import { DataTable } from '@/components/data-table/data-table';
import { getSessions, logoutAllDevices } from '@/services/sessions';
import { clearSyncedPushToken } from '@/lib/notifications/push-sync';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { useDataTableInstance } from '@/hooks/use-data-table-instance';
import { DataTablePagination } from '@/components/data-table/data-table-pagination';
import { DataTableViewOptions } from '@/components/data-table/data-table-view-options';
import { SessionLocationMap } from '@/components/session-location/session-location-map';
import { getDeviceIcon, SessionActions, getSessionsColumns } from './_components/columns';

const EMPTY_SESSIONS: Session[] = [];

export default function SessionsPage() {
  const router = useRouter();

  const queryClient = useQueryClient();

  const { t, locale } = useI18n();

  const [logoutAllOpen, setLogoutAllOpen] = useState(false);
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
  });

  const logoutAllMutation = useMutation({
    onError: (err) => toast.error(err.message),
    mutationFn: logoutAllDevices,
    onSuccess: () => {
      setLogoutAllOpen(false);
      clearSyncedPushToken();
      clearTokens();
      queryClient.clear();
      toast.success(t.sessions.logoutAllSuccess);
      router.replace('/login');
    },
  });

  const {
    error,
    refetch,
    isLoading,
    isFetching,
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
      <PageHeader
        title={t.sessions.title}
        description={t.sessions.description}
        icon={<Monitor className="size-5" />}
        actions={
          sessions.length > 0 ? (
            <Button
              size="sm"
              type="button"
              variant="outline"
              disabled={logoutAllMutation.isPending}
              onClick={() => setLogoutAllOpen(true)}
            >
              {logoutAllMutation.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <LogOut className="size-4" />
              )}
              {t.sessions.logoutAll}
            </Button>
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
        <Card className="max-w-full min-w-0 gap-0 overflow-hidden py-0">
          <CardContent className="p-0">
            <div className="hidden items-center justify-end gap-2 border-b px-5 py-3 md:flex">
              <DataTableViewOptions table={table} />
            </div>
            {isLoading ? (
              <div className="max-w-full min-w-0">
                <div className="divide-y md:hidden">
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
                <div className="hidden max-w-full overflow-x-auto md:block">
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
                <div className="flex items-center justify-between gap-2 border-t px-4 py-3 sm:px-5">
                  <Skeleton className="h-8 w-28" />
                  <div className="flex items-center gap-2">
                    <Skeleton className="h-8 w-8" />
                    <Skeleton className="h-8 w-8" />
                  </div>
                </div>
              </div>
            ) : (
              <div className={isFetching ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
                <div className="divide-y md:hidden">
                  {sessions.length > 0 ? (
                    sessions.map((session) => (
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
                    <EmptyState title={t.table.noResults} icon={<Monitor className="size-5" />} />
                  )}
                </div>

                <div className="hidden max-w-full overflow-x-auto md:block">
                  <DataTable table={table} columns={columns} />
                </div>
              </div>
            )}
            {!isLoading && (
              <DataTablePagination
                table={table}
                isFetching={isFetching}
                total={sessionsData?.meta.total ?? sessions.length}
              />
            )}
          </CardContent>
        </Card>
      )}
      <AlertDialog
        open={logoutAllOpen}
        onOpenChange={(open) => {
          if (!open && logoutAllMutation.isPending) return;
          setLogoutAllOpen(open);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.sessions.logoutAllConfirmTitle}</AlertDialogTitle>
            <AlertDialogDescription>
              {t.sessions.logoutAllConfirmDescription}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={logoutAllMutation.isPending}>
              {t.sessions.cancel}
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={logoutAllMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(event) => {
                event.preventDefault();
                logoutAllMutation.mutate();
              }}
            >
              {logoutAllMutation.isPending && <Loader2 className="size-4 animate-spin" />}
              {logoutAllMutation.isPending ? t.sessions.loggingOut : t.sessions.logoutAll}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
