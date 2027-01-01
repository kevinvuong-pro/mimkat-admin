'use client';

import {
  Car,
  Users,
  Wallet,
  Wrench,
  Activity,
  AlertTriangle,
  ClipboardList,
  LayoutDashboard,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';

import { apiClient } from '@/lib/api/api-client';
import { Skeleton } from '@/components/ui/skeleton';
import { formatVnd } from '@/lib/formatting/formatters';
import { PageHeader } from '@/components/ui/page-header';
import { executeRequest } from '@/lib/api/error-handler';
import { ErrorState } from '@/components/ui/state-display';
import { Card, CardTitle, CardHeader, CardContent } from '@/components/ui/card';

interface DashboardMetrics {
  newLeads: number;
  lowStockParts: number;
  totalVehicles: number;
  monthlyRevenue: number;
  totalCustomers: number;
  reservedVehicles: number;
  totalSalesOrders: number;
  availableVehicles: number;
  totalRepairOrders: number;
  preDeliveryVehicles: number;
  outstandingReceivables: number;
}

export default function ErpDashboardPage() {
  const query = useQuery({
    queryKey: ['erp', 'reports', 'dashboard'],
    queryFn: () => executeRequest<DashboardMetrics>(() => apiClient.get('/erp/reports/dashboard')),
  });

  const data = query.data;

  const cards = data
    ? [
        {
          icon: Car,
          label: 'Tổng xe tồn kho',
          value: String(data.totalVehicles),
          sub: `Sẵn sàng: ${data.availableVehicles} · Giữ chỗ: ${data.reservedVehicles}`,
        },
        {
          icon: Activity,
          label: 'Xe chờ bàn giao',
          sub: 'Xe đang chuẩn bị giao',
          value: String(data.preDeliveryVehicles),
        },
        {
          icon: Wallet,
          sub: 'Từ phiếu thu thực tế',
          label: 'Doanh thu tháng này',
          value: formatVnd(data.monthlyRevenue),
        },
        {
          icon: Wallet,
          label: 'Công nợ phải thu',
          sub: 'Đơn hàng bán xe & RO',
          value: formatVnd(data.outstandingReceivables),
        },
        {
          icon: Users,
          sub: `Lead mới: ${data.newLeads}`,
          label: 'Khách hàng đang hoạt động',
          value: String(data.totalCustomers),
        },
        {
          icon: ClipboardList,
          label: 'Đơn hàng bán xe',
          sub: 'Không tính đơn đã hủy',
          value: String(data.totalSalesOrders),
        },
        {
          icon: Wrench,
          label: 'Lệnh sửa chữa (RO)',
          sub: 'Tổng lệnh trong xưởng',
          value: String(data.totalRepairOrders),
        },
        {
          icon: AlertTriangle,
          sub: 'Cần nhập bổ sung',
          label: 'Phụ tùng dưới định mức',
          value: String(data.lowStockParts),
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bảng điều hành ERP"
        icon={<LayoutDashboard className="size-5" />}
        description="Số liệu tổng hợp thời gian thực từ cơ sở dữ liệu đại lý ô tô."
      />

      {query.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <Skeleton key={idx} className="h-28 w-full rounded-xl" />
          ))}
        </div>
      ) : query.isError ? (
        <ErrorState
          retryLabel="Thử lại"
          onRetry={() => query.refetch()}
          title="Không tải được số liệu dashboard"
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map((c) => {
            const Icon = c.icon;
            return (
              <Card key={c.label}>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-muted-foreground text-xs font-medium">
                    {c.label}
                  </CardTitle>
                  <Icon className="text-primary size-4" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold tracking-tight">{c.value}</div>
                  <p className="text-muted-foreground mt-1 text-xs">{c.sub}</p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
