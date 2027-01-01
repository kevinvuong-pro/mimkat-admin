'use client';

import { toast } from 'sonner';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, BarChart3 } from 'lucide-react';

import {
  Table,
  TableRow,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { apiClient } from '@/lib/api/api-client';
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { executeRequest } from '@/lib/api/error-handler';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { EmptyState, ErrorState } from '@/components/ui/state-display';

interface ReportPayload {
  title: string;
  rows: Record<string, number | string>[];
  columns: { key: string; width: number; header: string }[];
}

export default function ErpReportsPage() {
  const [type, setType] = useState<'parts' | 'sales' | 'inventory'>('inventory');

  const query = useQuery({
    queryKey: ['erp', 'reports', type],
    queryFn: () => executeRequest<ReportPayload>(() => apiClient.get(`/erp/reports/${type}`)),
  });

  const handleExport = async (format: 'csv' | 'xlsx') => {
    try {
      const data = await apiClient.get(`/erp/reports/${type}/export`, {
        params: { format },
        responseType: 'blob',
      });
      // apiClient response interceptor already unwraps response.data
      const blob = data instanceof Blob ? data : new Blob([data as unknown as BlobPart]);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mimkat-${type}-report.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(`Đã xuất báo cáo .${format}`);
    } catch {
      toast.error('Không thể xuất báo cáo');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Báo cáo vận hành"
        icon={<BarChart3 className="size-5" />}
        description="Báo cáo thực tế từ cơ sở dữ liệu với khả năng xuất Excel (.xlsx) và CSV."
        actions={
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => handleExport('csv')}>
              <Download className="size-4" />
              Xuất CSV
            </Button>
            <Button size="sm" onClick={() => handleExport('xlsx')}>
              <Download className="size-4" />
              Xuất Excel (.xlsx)
            </Button>
          </div>
        }
      />

      <Tabs value={type} onValueChange={(v) => setType(v as 'parts' | 'sales' | 'inventory')}>
        <TabsList>
          <TabsTrigger value="inventory">Tồn kho xe</TabsTrigger>
          <TabsTrigger value="sales">Đơn hàng bán xe</TabsTrigger>
          <TabsTrigger value="parts">Tồn kho phụ tùng</TabsTrigger>
        </TabsList>
      </Tabs>

      <Card>
        <CardContent className="p-0">
          {query.isLoading ? (
            <div className="p-6">
              <Skeleton className="h-24 w-full" />
            </div>
          ) : query.isError ? (
            <div className="p-6">
              <ErrorState
                retryLabel="Thử lại"
                title="Không tải được báo cáo"
                onRetry={() => query.refetch()}
              />
            </div>
          ) : !query.data?.rows.length ? (
            <EmptyState title="Không có dữ liệu báo cáo" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  {query.data.columns.map((col) => (
                    <TableHead key={col.key}>{col.header}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {query.data.rows.map((row, idx) => (
                  <TableRow key={idx}>
                    {query.data.columns.map((col) => (
                      <TableCell key={col.key} className="text-sm">
                        {String(row[col.key] ?? '—')}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
