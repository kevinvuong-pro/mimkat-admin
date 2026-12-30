'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ScrollText, ShieldAlert } from 'lucide-react';

import {
  Table,
  TableRow,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
} from '@/components/ui/table';
import {
  Dialog,
  DialogTitle,
  DialogHeader,
  DialogContent,
  DialogDescription,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useI18n } from '@/providers/i18n-provider';
import { hasPermission } from '@/lib/auth/permissions';
import { listSystemAuditLogs } from '@/services/audit';
import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { getErrorMessage } from '@/lib/api/error-handler';
import { SearchInput } from '@/components/ui/search-input';
import { PaginationBar } from '@/components/ui/pagination-bar';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';

const DEFAULT_PAGE_SIZE = 20;

export default function SystemAuditPage() {
  const { t } = useI18n();

  const currentUser = useCurrentUserStore((state) => state.currentUser);

  const [page, setPage] = useState(1);
  const [actionFilter, setActionFilter] = useState('');
  const [appliedAction, setAppliedAction] = useState('');
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [entityTypeFilter, setEntityTypeFilter] = useState('');
  const [appliedEntityType, setAppliedEntityType] = useState('');
  const [selectedMetadata, setSelectedMetadata] = useState<null | {
    action: string;
    metadata: Record<string, unknown>;
  }>(null);

  const permissions = currentUser?.permissions ?? [];
  const canReadAudit = hasPermission(permissions, 'audit', 'read');

  const query = useQuery({
    enabled: canReadAudit,
    queryKey: [
      'system-audit',
      { page, pageSize, action: appliedAction, entityType: appliedEntityType },
    ],
    queryFn: () =>
      listSystemAuditLogs({
        page,
        limit: pageSize,
        action: appliedAction || undefined,
        entityType: appliedEntityType || undefined,
      }),
  });

  if (!canReadAudit) {
    return (
      <EmptyState
        title={t.systemAudit.noPermissionTitle}
        icon={<ShieldAlert className="size-5" />}
        description={t.systemAudit.noPermissionDescription}
      />
    );
  }

  const items = query.data?.items ?? [];
  const meta = query.data?.meta;

  return (
    <div className="@container/main flex min-w-0 flex-col gap-5 sm:gap-6">
      <PageHeader
        title={t.systemAudit.title}
        description={t.systemAudit.description}
        icon={<ScrollText className="size-5" />}
      />

      <Card className="gap-0 overflow-hidden py-0">
        <form
          className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center"
          onSubmit={(event) => {
            event.preventDefault();
            setAppliedAction(actionFilter.trim());
            setAppliedEntityType(entityTypeFilter.trim());
            setPage(1);
          }}
        >
          <SearchInput
            value={actionFilter}
            onChange={setActionFilter}
            clearLabel={t.systemAudit.clearAction}
            placeholder={t.systemAudit.actionPlaceholder}
            containerClassName="min-w-0 flex-1 sm:max-w-xs"
            onClear={() => {
              setActionFilter('');
              setAppliedAction('');
              setPage(1);
            }}
          />
          <SearchInput
            value={entityTypeFilter}
            onChange={setEntityTypeFilter}
            containerClassName="min-w-0 sm:w-[220px]"
            clearLabel={t.systemAudit.clearEntityType}
            placeholder={t.systemAudit.entityTypePlaceholder}
            onClear={() => {
              setEntityTypeFilter('');
              setAppliedEntityType('');
              setPage(1);
            }}
          />
          <button hidden tabIndex={-1} type="submit" aria-hidden="true" />
        </form>

        <CardContent className="p-0">
          {query.isLoading ? (
            <div className="space-y-3 p-4">
              {Array.from({ length: 5 }).map((_, idx) => (
                <Skeleton key={idx} className="h-10 w-full rounded-lg" />
              ))}
            </div>
          ) : query.isError ? (
            <div className="p-6">
              <ErrorState
                retryLabel={t.systemAudit.retry}
                onRetry={() => void query.refetch()}
                title={t.systemAudit.loadErrorTitle}
                description={getErrorMessage(query.error, t.systemAudit.loadErrorDescription)}
              />
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              title={t.systemAudit.emptyTitle}
              icon={<ScrollText className="size-5" />}
              description={t.systemAudit.emptyDescription}
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t.systemAudit.colTime}</TableHead>
                      <TableHead>{t.systemAudit.colAction}</TableHead>
                      <TableHead>{t.systemAudit.colEntity}</TableHead>
                      <TableHead>{t.systemAudit.colActor}</TableHead>
                      <TableHead className="hidden md:table-cell">{t.systemAudit.colIp}</TableHead>
                      <TableHead className="text-right">{t.systemAudit.colDetails}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((log) => (
                      <TableRow key={log.id}>
                        <TableCell className="text-muted-foreground text-xs whitespace-nowrap tabular-nums">
                          {new Date(log.createdAt).toLocaleString('vi-VN')}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="font-mono text-xs">
                            {log.action}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs">
                          <span className="font-medium">{log.entityType}</span>
                          {log.entityId ? (
                            <span className="text-muted-foreground ml-1.5 font-mono text-[11px]">
                              {log.entityId.slice(0, 8)}
                            </span>
                          ) : null}
                        </TableCell>
                        <TableCell className="text-xs">
                          {log.actor?.fullName ||
                            log.actor?.username ||
                            log.actor?.email ||
                            t.systemAudit.systemActor}
                        </TableCell>
                        <TableCell className="text-muted-foreground hidden font-mono text-xs md:table-cell">
                          {log.ipAddress || '—'}
                        </TableCell>
                        <TableCell className="text-right">
                          {log.metadata && Object.keys(log.metadata).length > 0 ? (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 text-xs"
                              onClick={() =>
                                setSelectedMetadata({
                                  action: log.action,
                                  metadata: log.metadata ?? {},
                                })
                              }
                            >
                              {t.systemAudit.viewDetails}
                            </Button>
                          ) : (
                            <span className="text-muted-foreground text-xs">—</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {meta ? (
                <PaginationBar
                  page={meta.page}
                  total={meta.total}
                  onPageChange={setPage}
                  pageSize={meta.perPage}
                  totalPages={meta.totalPages}
                  isFetching={query.isFetching}
                  onPageSizeChange={(nextSize) => {
                    setPageSize(nextSize);
                    setPage(1);
                  }}
                />
              ) : null}
            </>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={selectedMetadata !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedMetadata(null);
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{t.systemAudit.dialogTitle}</DialogTitle>
            <DialogDescription className="font-mono text-xs">
              {selectedMetadata?.action}
            </DialogDescription>
          </DialogHeader>
          <pre className="bg-muted max-h-80 overflow-auto rounded-lg p-3 text-xs">
            {JSON.stringify(selectedMetadata?.metadata ?? {}, null, 2)}
          </pre>
        </DialogContent>
      </Dialog>
    </div>
  );
}
