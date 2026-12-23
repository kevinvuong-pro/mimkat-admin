'use client';

import { History } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';

import { Badge } from '@/components/ui/badge';
import { listAuditLogs } from '@/services/giapha';
import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/state-display';

export default function AuditLogsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['audit-logs'],
    queryFn: () => listAuditLogs({ limit: 50 }),
  });

  const items = data?.items ?? [];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        icon={<History className="size-5" />}
        title="Nhật ký kiểm toán (Audit Log)"
        description="Lịch sử bất biến ghi nhận mọi thay đổi quan trọng về gia phả, quan hệ, thành viên và phân quyền."
      />

      {isLoading ? (
        <div className="text-muted-foreground text-sm">Đang tải...</div>
      ) : items.length === 0 ? (
        <Card>
          <EmptyState title="Chưa có nhật ký thay đổi" icon={<History className="size-5" />} />
        </Card>
      ) : (
        <Card>
          <CardContent className="divide-y p-0">
            {items.map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 font-medium">
                    <Badge variant="outline">{log.action}</Badge>
                    <span>{log.entityType}</span>
                  </div>
                  <div className="text-muted-foreground text-xs">
                    Thực hiện: {log.actor?.fullName || log.actor?.email || 'Hệ thống'}
                    {log.approver
                      ? ` • Phê duyệt: ${log.approver.fullName || log.approver.email}`
                      : ''}
                    {log.reason ? ` • Lý do: ${log.reason}` : ''}
                  </div>
                </div>
                <div className="text-muted-foreground text-xs">
                  {new Date(log.createdAt).toLocaleString('vi-VN')}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
