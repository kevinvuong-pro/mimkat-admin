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
import {
  Select,
  SelectItem,
  SelectValue,
  SelectContent,
  SelectTrigger,
} from '@/components/ui/select';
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
import { getIntlLocale } from '@/lib/formatting/formatters';
import { PaginationBar } from '@/components/ui/pagination-bar';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';

const DEFAULT_PAGE_SIZE = 20;

export default function SystemAuditPage() {
  const { t, locale } = useI18n();

  const currentUser = useCurrentUserStore((state) => state.currentUser);

  const [page, setPage] = useState(1);
  const [actionQuery, setActionQuery] = useState('');
  const [entityType, setEntityType] = useState('ALL');
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [selectedEvent, setSelectedEvent] = useState<null | {
    action: string;
    userAgent?: null | string;
    metadata: Record<string, unknown>;
  }>(null);

  const debouncedAction = useDebouncedValue(actionQuery.trim(), 300);

  const permissions = currentUser?.permissions ?? [];
  const canReadAudit = hasPermission(permissions, 'audit', 'read');

  const query = useQuery({
    enabled: canReadAudit,
    queryKey: ['system-audit', { page, pageSize, entityType, action: debouncedAction }],
    queryFn: () =>
      listSystemAuditLogs({
        page,
        limit: pageSize,
        ...(debouncedAction ? { action: debouncedAction } : {}),
        ...(entityType !== 'ALL' ? { entityType } : {}),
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
        <div className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center sm:justify-between">
          <SearchInput
            value={actionQuery}
            containerClassName="sm:max-w-sm"
            clearLabel={t.systemAudit.clearSearch}
            placeholder={t.systemAudit.searchPlaceholder}
            onClear={() => {
              setActionQuery('');
              setPage(1);
            }}
            onChange={(nextValue) => {
              setActionQuery(nextValue);
              setPage(1);
            }}
          />
          <Select
            value={entityType}
            onValueChange={(nextValue) => {
              setEntityType(nextValue);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-full sm:w-44" aria-label={t.systemAudit.colEntity}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">{t.systemAudit.entityAll}</SelectItem>
              <SelectItem value="ROLE">{t.systemAudit.entityRole}</SelectItem>
              <SelectItem value="PERMISSION">{t.systemAudit.entityPermission}</SelectItem>
              <SelectItem value="USER">{t.systemAudit.entityUser}</SelectItem>
            </SelectContent>
          </Select>
        </div>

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
                    {items.map((log) => {
                      const hasDetails =
                        Boolean(log.userAgent) ||
                        Boolean(log.metadata && Object.keys(log.metadata).length > 0);
                      return (
                        <TableRow key={log.id}>
                          <TableCell className="text-muted-foreground text-xs whitespace-nowrap tabular-nums">
                            {new Date(log.createdAt).toLocaleString(getIntlLocale(locale))}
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
                            {hasDetails ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 text-xs"
                                onClick={() =>
                                  setSelectedEvent({
                                    action: log.action,
                                    userAgent: log.userAgent,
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
                      );
                    })}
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
        open={selectedEvent !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedEvent(null);
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{t.systemAudit.dialogTitle}</DialogTitle>
            <DialogDescription className="font-mono text-xs">
              {selectedEvent?.action}
            </DialogDescription>
          </DialogHeader>
          {selectedEvent?.userAgent ? (
            <div className="space-y-1">
              <p className="text-muted-foreground text-xs font-medium">{t.systemAudit.userAgent}</p>
              <p className="bg-muted rounded-lg px-3 py-2 font-mono text-xs break-all">
                {selectedEvent.userAgent}
              </p>
            </div>
          ) : null}
          {selectedEvent && Object.keys(selectedEvent.metadata).length > 0 ? (
            <pre className="bg-muted max-h-80 overflow-auto rounded-lg p-3 text-xs">
              {JSON.stringify(selectedEvent.metadata, null, 2)}
            </pre>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
