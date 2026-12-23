'use client';

import { toast } from 'sonner';
import { X, Check, ClipboardCheck } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/state-display';
import { listApprovals, rejectRequest, approveRequest } from '@/services/giapha';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

export default function ApprovalsPage() {
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['approvals'],
    queryFn: () => listApprovals({ limit: 50 }),
  });

  const approveMutation = useMutation({
    onError: (err: Error) => toast.error(err.message),
    mutationFn: (id: string) => approveRequest(id, 'Đã phê duyệt'),
    onSuccess: () => {
      toast.success('Đã phê duyệt đề xuất');
      void queryClient.invalidateQueries({ queryKey: ['approvals'] });
    },
  });
  const rejectMutation = useMutation({
    onError: (err: Error) => toast.error(err.message),
    mutationFn: (id: string) => rejectRequest(id, 'Từ chối đề xuất'),
    onSuccess: () => {
      toast.success('Đã từ chối đề xuất');
      void queryClient.invalidateQueries({ queryKey: ['approvals'] });
    },
  });

  const items = data?.items ?? [];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Phê duyệt thay đổi"
        icon={<ClipboardCheck className="size-5" />}
        description="Kiểm duyệt các đề xuất quan trọng về quan hệ huyết thống, hôn nhân, gộp danh tính Person và phân nhánh."
      />

      {isLoading ? (
        <div className="text-muted-foreground text-sm">Đang tải...</div>
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            title="Không có đề xuất phê duyệt nào"
            icon={<ClipboardCheck className="size-5" />}
          />
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {items.map((req) => (
            <Card key={req.id}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base">
                    {req.actionType} • {req.entityType}
                  </CardTitle>
                  <Badge variant={req.status === 'PENDING' ? 'default' : 'secondary'}>
                    {req.status}
                  </Badge>
                </div>
                <CardDescription>
                  Người đề xuất: {req.requester?.fullName || req.requester?.email || '—'} •{' '}
                  {new Date(req.createdAt).toLocaleString('vi-VN')}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                {req.reason && <p className="text-sm">{req.reason}</p>}
                {req.status === 'PENDING' && (
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => approveMutation.mutate(req.id)}>
                      <Check className="mr-1 size-4" /> Duyệt
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => rejectMutation.mutate(req.id)}
                    >
                      <X className="mr-1 size-4" /> Từ chối
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
