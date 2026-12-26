'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { History, RotateCcw, ChevronDown } from 'lucide-react';

import {
  getEntityTypeLabel,
  getAuditActionLabel,
  toFriendlyVietnameseError,
  formatDataEntriesForDisplay,
} from '@/lib/giapha/vn-labels';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { hasPermission } from '@/lib/auth/permissions';
import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { listAuditLogs, listGenealogies } from '@/services/giapha';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';
import { FormField, PaginationBar, SELECT_CLASS_NAME } from '@/components/giapha/giapha-shared';

const PAGE_SIZE = 20;

export default function AuditLogsPage() {
  const currentUser = useCurrentUserStore((state) => state.currentUser);

  const [page, setPage] = useState(1);
  const [entityType, setEntityType] = useState('');
  const [genealogyId, setGenealogyId] = useState('');

  const permissions = currentUser?.permissions ?? [];
  const canReadGenealogies = hasPermission(permissions, 'genealogies', 'read');

  const { data: genealogiesData } = useQuery({
    enabled: canReadGenealogies,
    queryKey: ['genealogies', 'audit-filter'],
    queryFn: () => listGenealogies({ limit: 50 }),
  });
  const { data, error, isError, refetch, isLoading } = useQuery({
    queryKey: ['audit-logs', page, canReadGenealogies ? genealogyId : '', entityType],
    queryFn: () =>
      listAuditLogs({
        page,
        limit: PAGE_SIZE,
        entityType: entityType || undefined,
        genealogyId: canReadGenealogies ? genealogyId || undefined : undefined,
      }),
  });

  const items = data?.items ?? [];
  const meta = data?.meta;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Nhật ký lịch sử thay đổi"
        icon={<History className="size-5" />}
        description={
          canReadGenealogies
            ? 'Ghi chép nguyên vẹn người thực hiện, thời điểm, người phê duyệt, lý do và nội dung trước – sau mỗi lần cập nhật hệ thống và sổ gia phả. Nhật ký được bảo toàn vĩnh viễn.'
            : 'Ghi chép nguyên vẹn người thực hiện, thời điểm và nội dung trước – sau mỗi thao tác quản trị phân quyền và tài khoản hệ thống.'
        }
      />

      <Card className="py-4">
        <CardContent
          className={`grid gap-3.5 ${
            canReadGenealogies
              ? 'sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto] lg:items-end'
              : 'sm:grid-cols-[1fr_auto] sm:items-end'
          }`}
        >
          {canReadGenealogies && (
            <FormField htmlFor="audit-gen" label="Lọc theo sổ gia phả">
              <select
                id="audit-gen"
                value={genealogyId}
                className={SELECT_CLASS_NAME}
                onChange={(e) => {
                  setGenealogyId(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">Tất cả sổ gia phả & hệ thống</option>
                {(genealogiesData?.items ?? []).map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </FormField>
          )}

          <FormField htmlFor="audit-entity" label="Lọc theo loại thông tin">
            <select
              id="audit-entity"
              value={entityType}
              className={SELECT_CLASS_NAME}
              onChange={(e) => {
                setEntityType(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Tất cả loại thông tin</option>
              <option value="Role">Vai trò phân quyền</option>
              <option value="Permission">Quyền hạn hệ thống</option>
              <option value="UserRole">Phân quyền tài khoản</option>
              {canReadGenealogies && (
                <>
                  <option value="Genealogy">Sổ gia phả</option>
                  <option value="Person">Hồ sơ cá nhân</option>
                  <option value="GenealogyPerson">Tộc nhân trong sổ phả</option>
                  <option value="ParentChildRelationship">Quan hệ Cha mẹ – Con</option>
                  <option value="Marriage">Quan hệ hôn nhân</option>
                  <option value="Branch">Chi / nhánh dòng họ</option>
                  <option value="GenealogyMembership">Thành viên & Yêu cầu gia nhập</option>
                </>
              )}
            </select>
          </FormField>

          <div className="flex items-end">
            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={!genealogyId && !entityType}
              onClick={() => {
                setGenealogyId('');
                setEntityType('');
                setPage(1);
              }}
            >
              <RotateCcw className="size-4" />
              Đặt lại bộ lọc
            </Button>
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <Card>
          <CardContent className="text-muted-foreground py-10 text-center text-sm">
            Đang mở nhật ký lịch sử thay đổi...
          </CardContent>
        </Card>
      ) : isError ? (
        <ErrorState
          retryLabel="Thử tải lại"
          onRetry={() => void refetch()}
          title="Không thể mở nhật ký lịch sử thay đổi"
          description={toFriendlyVietnameseError(
            error,
            'Chỉ Trưởng ban gia phả hoặc Quản trị hệ thống mới có quyền xem nhật ký quản trị này.',
          )}
        />
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            icon={<History className="size-5" />}
            title="Chưa có bản ghi lịch sử nào khớp bộ lọc"
            description="Mọi thay đổi quan trọng trên sổ gia phả sẽ tự động được ghi lại tại đây."
          />
        </Card>
      ) : (
        <>
          <Card className="overflow-hidden">
            <CardContent className="divide-y p-0">
              {items.map((log) => {
                const beforeEntries = formatDataEntriesForDisplay(log.beforeData);
                const afterEntries = formatDataEntriesForDisplay(log.afterData);
                const hasDetails = beforeEntries.length > 0 || afterEntries.length > 0;

                return (
                  <details key={log.id} className="group p-4 text-sm">
                    <summary className="flex cursor-pointer list-none flex-col justify-between gap-2 sm:flex-row sm:items-center">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                          <Badge variant="secondary" className="text-xs font-medium">
                            {getAuditActionLabel(log.action)}
                          </Badge>
                          <span>{getEntityTypeLabel(log.entityType)}</span>
                        </div>

                        <div className="text-muted-foreground text-xs leading-relaxed">
                          Người thực hiện:{' '}
                          <strong className="text-foreground">
                            {log.actor?.fullName || log.actor?.email || 'Hệ thống'}
                          </strong>
                          {log.approver ? (
                            <>
                              {' • '}Người phê duyệt:{' '}
                              <strong className="text-foreground">
                                {log.approver.fullName || log.approver.email}
                              </strong>
                            </>
                          ) : null}
                          {log.reason ? ` • Lý do: ${log.reason}` : ''}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 text-xs">
                        <span className="text-muted-foreground">
                          {new Date(log.createdAt).toLocaleString('vi-VN')}
                        </span>
                        {hasDetails && (
                          <span className="text-primary inline-flex items-center gap-1 text-xs font-medium">
                            Chi tiết
                            <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" />
                          </span>
                        )}
                      </div>
                    </summary>

                    {hasDetails && (
                      <div className="mt-3 grid gap-2.5 text-xs md:grid-cols-2">
                        {beforeEntries.length > 0 && (
                          <div className="bg-muted/35 space-y-1 rounded-lg border p-3">
                            <div className="text-muted-foreground text-xs font-semibold uppercase">
                              Thông tin trước khi sửa
                            </div>
                            {beforeEntries.map((entry) => (
                              <div key={entry.key}>
                                <span className="text-muted-foreground">{entry.label}: </span>
                                <strong className="break-words">{entry.value}</strong>
                              </div>
                            ))}
                          </div>
                        )}

                        {afterEntries.length > 0 && (
                          <div className="border-primary/25 bg-primary/5 space-y-1 rounded-lg border p-3">
                            <div className="text-primary text-xs font-semibold uppercase">
                              Thông tin sau khi cập nhật
                            </div>
                            {afterEntries.map((entry) => (
                              <div key={entry.key}>
                                <span className="text-muted-foreground">{entry.label}: </span>
                                <strong className="break-words">{entry.value}</strong>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </details>
                );
              })}
            </CardContent>
          </Card>

          {meta && (
            <PaginationBar
              page={meta.page}
              total={meta.total}
              isLoading={isLoading}
              onPageChange={setPage}
              itemLabel="bản ghi lịch sử"
              totalPages={meta.totalPages}
            />
          )}
        </>
      )}
    </div>
  );
}
