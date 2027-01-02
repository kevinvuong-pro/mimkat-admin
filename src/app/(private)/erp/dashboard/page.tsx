'use client';

import {
  Car,
  Boxes,
  Users,
  Wallet,
  Wrench,
  Activity,
  BarChart3,
  RefreshCw,
  UserCheck,
  ArrowRight,
  ShoppingCart,
  AlertTriangle,
  ClipboardList,
  LayoutDashboard,
} from 'lucide-react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';

import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  ErpStatCard,
  type ErpTone,
  ErpStatGridSkeleton,
} from '@/app/(private)/erp/_components/erp-ui';
import { apiClient } from '@/lib/api/api-client';
import { Skeleton } from '@/components/ui/skeleton';
import { formatVnd } from '@/lib/formatting/formatters';
import { PageHeader } from '@/components/ui/page-header';
import { executeRequest } from '@/lib/api/error-handler';
import { ErrorState } from '@/components/ui/state-display';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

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

const QUICK_LINKS = [
  {
    icon: UserCheck,
    href: '/erp/crm',
    title: 'CRM & Lái thử',
    tone: 'info' as ErpTone,
    desc: 'Quản lý Lead & đặt lịch',
  },
  {
    href: '/erp/sales',
    icon: ClipboardList,
    tone: 'primary' as ErpTone,
    title: 'Bán hàng & Báo giá',
    desc: 'Tạo báo giá & hợp đồng',
  },
  {
    icon: Boxes,
    title: 'Kho xe (VIN)',
    href: '/erp/inventory',
    tone: 'success' as ErpTone,
    desc: 'Nhập xe & điều chuyển',
  },
  {
    icon: ShoppingCart,
    title: 'Mua hàng (PO)',
    href: '/erp/procurement',
    tone: 'warning' as ErpTone,
    desc: 'Đề nghị & nhận xe mới',
  },
  {
    icon: Wrench,
    href: '/erp/service',
    tone: 'info' as ErpTone,
    title: 'Dịch vụ hậu mãi',
    desc: 'Lệnh sửa chữa & lịch hẹn',
  },
  {
    icon: Wallet,
    href: '/erp/finance',
    tone: 'success' as ErpTone,
    title: 'Tài chính & Thu chi',
    desc: 'Phiếu thu/chi & công nợ',
  },
];

const QUICK_ICON_BG: Record<ErpTone, string> = {
  primary: 'bg-primary/10 text-primary',
  muted: 'bg-muted text-muted-foreground',
  danger: 'bg-destructive/10 text-destructive',
  info: 'bg-info/12 text-sky-700 dark:text-info',
  warning: 'bg-warning/15 text-amber-700 dark:text-warning',
  success: 'bg-success/12 text-emerald-700 dark:text-success',
};

export default function ErpDashboardPage() {
  const query = useQuery({
    queryKey: ['erp', 'reports', 'dashboard'],
    queryFn: () => executeRequest<DashboardMetrics>(() => apiClient.get('/erp/reports/dashboard')),
  });

  const data = query.data;

  const otherVehicles = data
    ? Math.max(
        0,
        data.totalVehicles -
          data.availableVehicles -
          data.reservedVehicles -
          data.preDeliveryVehicles,
      )
    : 0;

  const stockSegments = data
    ? [
        {
          label: 'Sẵn sàng bán',
          barClass: 'bg-emerald-500',
          dotClass: 'bg-emerald-500',
          value: data.availableVehicles,
        },
        {
          label: 'Đã giữ chỗ',
          barClass: 'bg-amber-500',
          dotClass: 'bg-amber-500',
          value: data.reservedVehicles,
        },
        {
          label: 'Chờ bàn giao',
          barClass: 'bg-sky-500',
          dotClass: 'bg-sky-500',
          value: data.preDeliveryVehicles,
        },
        {
          value: otherVehicles,
          label: 'Trạng thái khác',
          barClass: 'bg-muted-foreground/35',
          dotClass: 'bg-muted-foreground/45',
        },
      ]
    : [];

  const totalForBar = data && data.totalVehicles > 0 ? data.totalVehicles : 1;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bảng điều hành ERP"
        icon={<LayoutDashboard className="size-5" />}
        description="Số liệu tổng hợp thời gian thực từ cơ sở dữ liệu đại lý ô tô."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={query.isFetching}
              onClick={() => query.refetch()}
            >
              <RefreshCw className={cn('size-4', query.isFetching && 'animate-spin')} />
              Làm mới
            </Button>
            <Button asChild size="sm">
              <Link href="/erp/reports">
                <BarChart3 className="size-4" />
                Xuất báo cáo
              </Link>
            </Button>
          </div>
        }
      />

      {query.isLoading ? (
        <div className="space-y-4">
          <ErpStatGridSkeleton count={4} />
          <ErpStatGridSkeleton count={4} />
          <div className="grid gap-4 lg:grid-cols-3">
            <Skeleton className="h-52 rounded-xl lg:col-span-2" />
            <Skeleton className="h-52 rounded-xl" />
          </div>
        </div>
      ) : query.isError ? (
        <ErrorState
          retryLabel="Thử lại"
          onRetry={() => query.refetch()}
          title="Không tải được số liệu dashboard"
        />
      ) : data ? (
        <>
          {/* Alerts Strip */}
          {(data.lowStockParts > 0 || data.newLeads > 0 || data.preDeliveryVehicles > 0) && (
            <div className="grid gap-3 md:grid-cols-3">
              {data.lowStockParts > 0 && (
                <Link
                  href="/erp/parts"
                  className="border-destructive/25 bg-destructive/5 hover:bg-destructive/10 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 transition-colors"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="bg-destructive/15 text-destructive flex size-8 shrink-0 items-center justify-center rounded-lg">
                      <AlertTriangle className="size-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-foreground truncate text-sm font-medium">
                        {data.lowStockParts} phụ tùng sắp hết
                      </p>
                      <p className="text-muted-foreground text-xs">Cần nhập bổ sung sớm</p>
                    </div>
                  </div>
                  <ArrowRight className="text-destructive size-4 shrink-0" />
                </Link>
              )}
              {data.newLeads > 0 && (
                <Link
                  href="/erp/crm"
                  className="border-info/25 bg-info/5 hover:bg-info/10 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 transition-colors"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="bg-info/15 dark:text-info flex size-8 shrink-0 items-center justify-center rounded-lg text-sky-700">
                      <UserCheck className="size-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-foreground truncate text-sm font-medium">
                        {data.newLeads} Lead mới cần liên hệ
                      </p>
                      <p className="text-muted-foreground text-xs">Chăm sóc khách hàng tiềm năng</p>
                    </div>
                  </div>
                  <ArrowRight className="dark:text-info size-4 shrink-0 text-sky-700" />
                </Link>
              )}
              {data.preDeliveryVehicles > 0 && (
                <Link
                  href="/erp/sales"
                  className="border-warning/30 bg-warning/5 hover:bg-warning/10 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 transition-colors"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="bg-warning/20 dark:text-warning flex size-8 shrink-0 items-center justify-center rounded-lg text-amber-700">
                      <Activity className="size-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-foreground truncate text-sm font-medium">
                        {data.preDeliveryVehicles} xe chờ bàn giao
                      </p>
                      <p className="text-muted-foreground text-xs">Hoàn tất thủ tục giao xe</p>
                    </div>
                  </div>
                  <ArrowRight className="dark:text-warning size-4 shrink-0 text-amber-700" />
                </Link>
              )}
            </div>
          )}

          {/* Primary KPI Row */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <ErpStatCard
              tone="success"
              href="/erp/finance"
              sub="Từ phiếu thu thực tế"
              label="Doanh thu tháng này"
              icon={<Wallet className="size-4" />}
              value={formatVnd(data.monthlyRevenue)}
            />
            <ErpStatCard
              tone="warning"
              href="/erp/finance"
              label="Công nợ phải thu"
              sub="Đơn hàng bán xe & RO"
              icon={<Wallet className="size-4" />}
              value={formatVnd(data.outstandingReceivables)}
            />
            <ErpStatCard
              tone="primary"
              href="/erp/inventory"
              label="Tổng xe tồn kho"
              icon={<Car className="size-4" />}
              value={String(data.totalVehicles)}
              sub={`Sẵn sàng: ${data.availableVehicles} · Giữ chỗ: ${data.reservedVehicles}`}
            />
            <ErpStatCard
              tone="info"
              href="/erp/sales"
              label="Đơn hàng bán xe"
              sub="Không tính đơn đã hủy"
              value={String(data.totalSalesOrders)}
              icon={<ClipboardList className="size-4" />}
            />
          </div>

          {/* Secondary KPI Row */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <ErpStatCard
              tone="info"
              href="/erp/inventory"
              label="Xe chờ bàn giao"
              sub="Đang chuẩn bị giao khách"
              icon={<Activity className="size-4" />}
              value={String(data.preDeliveryVehicles)}
            />
            <ErpStatCard
              tone="primary"
              href="/erp/customers"
              label="Khách hàng hoạt động"
              sub={`Lead mới: ${data.newLeads}`}
              icon={<Users className="size-4" />}
              value={String(data.totalCustomers)}
            />
            <ErpStatCard
              tone="warning"
              href="/erp/service"
              label="Lệnh sửa chữa (RO)"
              sub="Tổng lệnh trong xưởng"
              icon={<Wrench className="size-4" />}
              value={String(data.totalRepairOrders)}
            />
            <ErpStatCard
              href="/erp/parts"
              sub="Cần nhập bổ sung"
              label="Phụ tùng dưới định mức"
              value={String(data.lowStockParts)}
              icon={<AlertTriangle className="size-4" />}
              tone={data.lowStockParts > 0 ? 'danger' : 'success'}
            />
          </div>

          {/* Inventory Breakdown + Quick Actions */}
          <div className="grid gap-4 lg:grid-cols-5">
            <Card className="lg:col-span-3">
              <CardHeader className="flex flex-row items-start justify-between gap-2 pb-2">
                <div>
                  <CardTitle className="text-base">Cơ cấu tồn kho xe (VIN)</CardTitle>
                  <CardDescription>
                    Phân bổ {data.totalVehicles} xe vật lý theo trạng thái sẵn sàng
                  </CardDescription>
                </div>
                <Button asChild size="sm" variant="ghost">
                  <Link href="/erp/inventory">
                    Xem kho xe
                    <ArrowRight className="size-3.5" />
                  </Link>
                </Button>
              </CardHeader>
              <CardContent className="space-y-5">
                {/* Stacked bar */}
                <div className="bg-muted flex h-3.5 w-full overflow-hidden rounded-full">
                  {stockSegments.map((seg) =>
                    seg.value > 0 ? (
                      <div
                        key={seg.label}
                        title={`${seg.label}: ${seg.value}`}
                        style={{ width: `${(seg.value / totalForBar) * 100}%` }}
                        className={cn('h-full transition-all duration-300', seg.barClass)}
                      />
                    ) : null,
                  )}
                </div>

                {/* Breakdown grid */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {stockSegments.map((seg) => {
                    const pct =
                      data.totalVehicles > 0
                        ? Math.round((seg.value / data.totalVehicles) * 100)
                        : 0;
                    return (
                      <div key={seg.label} className="bg-surface rounded-lg border px-3 py-2.5">
                        <div className="flex items-center gap-1.5">
                          <span className={cn('size-2 rounded-full', seg.dotClass)} />
                          <span className="text-muted-foreground truncate text-xs">
                            {seg.label}
                          </span>
                        </div>
                        <div className="mt-1 flex items-baseline justify-between gap-1">
                          <span className="text-lg font-bold tabular-nums">{seg.value}</span>
                          <span className="text-muted-foreground text-[11px] tabular-nums">
                            {pct}%
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Truy cập nhanh</CardTitle>
                <CardDescription>Đi thẳng tới phân hệ nghiệp vụ thường dùng</CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {QUICK_LINKS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="hover:border-primary/35 hover:bg-muted/50 group flex items-center gap-2.5 rounded-lg border p-2.5 transition-colors"
                    >
                      <div
                        className={cn(
                          'flex size-8 shrink-0 items-center justify-center rounded-md',
                          QUICK_ICON_BG[item.tone],
                        )}
                      >
                        <Icon className="size-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-foreground truncate text-xs font-semibold">
                          {item.title}
                        </p>
                        <p className="text-muted-foreground truncate text-[11px]">{item.desc}</p>
                      </div>
                    </Link>
                  );
                })}
              </CardContent>
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}
