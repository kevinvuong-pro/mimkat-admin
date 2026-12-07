'use client';

import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import { LogOut, Loader2 } from 'lucide-react';
import { useMemo, useState, useEffect } from 'react';
import type { PaginationState } from '@tanstack/react-table';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import {
  Card,
  CardTitle,
  CardAction,
  CardHeader,
  CardContent,
  CardDescription,
} from '@/components/ui/card';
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
import { Button } from '@/components/ui/button';
import { getSessions } from '@/services/sessions';
import { logoutAllDevices } from '@/services/users';
import { Skeleton } from '@/components/ui/skeleton';
import { useI18n } from '@/providers/i18n-provider';
import { getSessionsColumns } from './_components/columns';
import { DataTable } from '@/components/data-table/data-table';
import { useDataTableInstance } from '@/hooks/use-data-table-instance';
import { DataTablePagination } from '@/components/data-table/data-table-pagination';
import { DataTableViewOptions } from '@/components/data-table/data-table-view-options';

const EMPTY_SESSIONS: Session[] = [];

export default function SessionsPage() {
  const router = useRouter();
  const { t, locale } = useI18n();
  const queryClient = useQueryClient();

  const [isLogoutAllOpen, setIsLogoutAllOpen] = useState(false);
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
  });

  const { data: sessionsData, isLoading } = useQuery({
    queryKey: ['sessions', pagination.pageIndex, pagination.pageSize],
    queryFn: () => getSessions({ page: pagination.pageIndex + 1, limit: pagination.pageSize }),
  });

  useEffect(() => {
    const totalPages = sessionsData?.meta.totalPages;
    if (totalPages !== undefined && totalPages > 0 && pagination.pageIndex >= totalPages) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPagination((prev) => ({ ...prev, pageIndex: Math.max(0, totalPages - 1) }));
    }
  }, [sessionsData?.meta.totalPages, pagination.pageIndex]);

  const { mutate: logoutAllMutation, isPending: isLogoutAllPending } = useMutation({
    mutationFn: () => logoutAllDevices(),
    onError: (error) => toast.error(error.message),
    onSuccess: () => {
      toast.success(t.sessions.logoutAllSuccess);
      setIsLogoutAllOpen(false);
      queryClient.clear();
      router.replace('/login');
    },
  });

  const columns = useMemo(() => getSessionsColumns(t, locale), [t, locale]);

  const table = useDataTableInstance({
    pagination,
    manualPagination: true,
    columns,
    getRowId: (row) => row.id,
    data: sessionsData?.items ?? EMPTY_SESSIONS,
    onPaginationChange: setPagination,
    pageCount: sessionsData?.meta.totalPages ?? 0,
  });

  return (
    <>
      <div className="@container/main flex max-w-full min-w-0 flex-col gap-4 md:gap-6">
        <Card className="max-w-full min-w-0">
          <CardHeader className="px-4 sm:px-6">
            <CardTitle>{t.sessions.title}</CardTitle>
            <CardDescription>{t.sessions.description}</CardDescription>
            <CardAction>
              <div className="flex items-center gap-2">
                {(sessionsData?.meta.total ?? 0) > 1 && (
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    aria-label={t.sessions.logoutAll}
                    onClick={() => setIsLogoutAllOpen(true)}
                  >
                    <LogOut />
                    <span className="hidden sm:inline">{t.sessions.logoutAll}</span>
                  </Button>
                )}
                <DataTableViewOptions table={table} />
              </div>
            </CardAction>
          </CardHeader>
          <CardContent className="flex max-w-full min-w-0 flex-col gap-4 overflow-x-auto px-4 sm:px-6">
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

      <AlertDialog open={isLogoutAllOpen} onOpenChange={setIsLogoutAllOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-destructive">
              {t.sessions.logoutAllConfirmTitle}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t.sessions.logoutAllConfirmDescription}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isLogoutAllPending}>{t.sessions.cancel}</AlertDialogCancel>
            <AlertDialogAction
              disabled={isLogoutAllPending}
              onClick={(event) => {
                event.preventDefault();
                logoutAllMutation();
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isLogoutAllPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                t.sessions.confirm
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
