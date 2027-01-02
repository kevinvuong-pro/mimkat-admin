'use client';

import {
  Boxes,
  Rows3,
  Wrench,
  Columns3,
  Download,
  BarChart3,
  ClipboardList,
  FileSpreadsheet,
} from 'lucide-react';
import { toast } from 'sonner';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';

import {
  Table,
  TableRow,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import {
  ErpToolbar,
  ErpStatCard,
  ErpSubmitSpinner,
  ErpTableSkeleton,
} from '@/app/(private)/erp/_components/erp-ui';
import { apiClient } from '@/lib/api/api-client';
import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { executeRequest } from '@/lib/api/error-handler';
import { SearchInput } from '@/components/ui/search-input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { EmptyState, ErrorState } from '@/components/ui/state-display';

interface ReportPayload {
  title: string;
  rows: Record<string, number | string>[];
  columns: { key: string; width: number; header: string }[];
}

const REPORT_META = {
  sales: {
    label: 'Đơn hàng bán xe',
    desc: 'Tổng hợp đơn hàng, doanh thu và công nợ bán xe.',
  },
  inventory: {
    label: 'Tồn kho xe',
    desc: 'Danh sách xe vật lý theo số VIN, kho và giá nhập.',
  },
  parts: {
    label: 'Tồn kho phụ tùng',
    desc: 'Theo dõi SKU phụ tùng, số lượng tồn và định mức.',
  },
};

export default function ErpReportsPage() {
  const [search, setSearch] = useState('');
  const [exporting, setExporting] = useState<null | 'csv' | 'xlsx'>(null);
  const [type, setType] = useState<'parts' | 'sales' | 'inventory'>('inventory');

  const query = useQuery({
    queryKey: ['erp', 'reports', type],
    queryFn: () => executeRequest<ReportPayload>(() => apiClient.get(`/erp/reports/${type}`)),
  });

  const handleExport = async (format: 'csv' | 'xlsx') => {
    setExporting(format);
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
    } finally {
      setExporting(null);
    }
  };

  const rows = query.data?.rows ?? [];
  const columns = query.data?.columns ?? [];
  const qSearch = search.trim().toLowerCase();
  const filteredRows = qSearch
    ? rows.filter((row) =>
        Object.values(row).some((val) =>
          String(val ?? '')
            .toLowerCase()
            .includes(qSearch),
        ),
      )
    : rows;

  const isNumericColumn = (key: string) => {
    if (!rows.length) return false;
    const sample = rows[0][key];
    return typeof sample === 'number';
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Báo cáo vận hành"
        icon={<BarChart3 className="size-5" />}
        description="Báo cáo thực tế từ cơ sở dữ liệu với khả năng xuất Excel (.xlsx) và CSV."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={Boolean(exporting)}
              onClick={() => handleExport('csv')}
            >
              {exporting === 'csv' ? <ErpSubmitSpinner /> : <Download className="size-4" />}
              Xuất CSV
            </Button>
            <Button size="sm" disabled={Boolean(exporting)} onClick={() => handleExport('xlsx')}>
              {exporting === 'xlsx' ? <ErpSubmitSpinner /> : <FileSpreadsheet className="size-4" />}
              Xuất Excel (.xlsx)
            </Button>
          </div>
        }
      />

      <Tabs
        value={type}
        onValueChange={(v) => {
          setType(v as 'parts' | 'sales' | 'inventory');
          setSearch('');
        }}
      >
        <TabsList>
          <TabsTrigger value="inventory" className="gap-1.5">
            <Boxes className="size-4" />
            Tồn kho xe
          </TabsTrigger>
          <TabsTrigger value="sales" className="gap-1.5">
            <ClipboardList className="size-4" />
            Đơn hàng bán xe
          </TabsTrigger>
          <TabsTrigger value="parts" className="gap-1.5">
            <Wrench className="size-4" />
            Tồn kho phụ tùng
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Summary Strip */}
      <div className="grid gap-3 sm:grid-cols-3">
        <ErpStatCard
          tone="primary"
          label="Báo cáo đang xem"
          sub={REPORT_META[type].desc}
          value={REPORT_META[type].label}
          icon={<BarChart3 className="size-4" />}
        />
        <ErpStatCard
          tone="info"
          value={rows.length}
          label="Tổng số dòng dữ liệu"
          icon={<Rows3 className="size-4" />}
          sub={qSearch ? `Khớp lọc: ${filteredRows.length} dòng` : 'Dữ liệu thời gian thực'}
        />
        <ErpStatCard
          tone="success"
          value={columns.length}
          label="Số cột xuất file"
          sub="Hỗ trợ CSV & Excel (.xlsx)"
          icon={<Columns3 className="size-4" />}
        />
      </div>

      <Card className="gap-0 overflow-hidden py-0">
        <ErpToolbar countLabel="dòng dữ liệu" count={filteredRows.length}>
          <SearchInput
            value={search}
            className="w-64"
            onChange={setSearch}
            clearLabel="Xóa tìm kiếm"
            onClear={() => setSearch('')}
            placeholder="Lọc nhanh trong bảng báo cáo..."
          />
        </ErpToolbar>
        <CardContent className="p-0">
          {query.isLoading ? (
            <ErpTableSkeleton cols={6} rows={7} />
          ) : query.isError ? (
            <div className="p-6">
              <ErrorState
                retryLabel="Thử lại"
                title="Không tải được báo cáo"
                onRetry={() => query.refetch()}
              />
            </div>
          ) : !filteredRows.length ? (
            <EmptyState
              icon={<BarChart3 className="size-5" />}
              description="Thử chọn loại báo cáo khác hoặc xóa bộ lọc tìm kiếm."
              title={qSearch ? 'Không có dòng dữ liệu khớp từ khóa' : 'Không có dữ liệu báo cáo'}
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/35 hover:bg-muted/35">
                  {columns.map((col) => (
                    <TableHead
                      key={col.key}
                      className={isNumericColumn(col.key) ? 'text-right' : undefined}
                    >
                      {col.header}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRows.map((row, idx) => (
                  <TableRow key={idx}>
                    {columns.map((col) => {
                      const val = row[col.key];
                      const numeric = typeof val === 'number';
                      return (
                        <TableCell
                          key={col.key}
                          className={
                            numeric ? 'text-right text-sm font-medium tabular-nums' : 'text-sm'
                          }
                        >
                          {val === null || val === undefined || val === ''
                            ? '—'
                            : numeric
                              ? val.toLocaleString('vi-VN')
                              : String(val)}
                        </TableCell>
                      );
                    })}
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
