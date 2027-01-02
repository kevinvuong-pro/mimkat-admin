'use client';

import {
  Plus,
  Boxes,
  Wallet,
  Wrench,
  ArrowUpRight,
  AlertTriangle,
  ArrowDownLeft,
} from 'lucide-react';
import { toast } from 'sonner';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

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
  DialogFooter,
  DialogHeader,
  DialogContent,
  DialogTrigger,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  Select,
  SelectItem,
  SelectValue,
  SelectContent,
  SelectTrigger,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { listWarehouses } from '@/services/erp';
import {
  ErpToolbar,
  ErpStatCard,
  ErpFilterPills,
  ErpProgressBar,
  ErpStatusBadge,
  ErpSubmitSpinner,
  ErpTableSkeleton,
} from '@/app/(private)/erp/_components/erp-ui';
import { apiClient } from '@/lib/api/api-client';
import { formatVnd } from '@/lib/formatting/formatters';
import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { executeRequest } from '@/lib/api/error-handler';
import { SearchInput } from '@/components/ui/search-input';
import type { PaginatedData } from '@/types/api/api-response';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { issuePartStock, createSparePart, receivePartStock } from '@/services/erp-ops';

interface SparePartItem {
  id: string;
  sku: string;
  name: string;
  unit: string;
  costPrice: number;
  unitPrice: number;
  totalStock: number;
  isLowStock: boolean;
  minStockLevel: number;
  category: null | { name: string };
}

export default function ErpPartsPage() {
  const queryClient = useQueryClient();

  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [unit, setUnit] = useState('Cái');
  const [search, setSearch] = useState('');
  const [minStock, setMinStock] = useState('5');
  const [quantity, setQuantity] = useState('1');
  const [costPrice, setCostPrice] = useState('');
  const [unitPrice, setUnitPrice] = useState('');
  // Create Part modal
  const [partOpen, setPartOpen] = useState(false);
  const [warehouseId, setWarehouseId] = useState('');
  const [stockFilter, setStockFilter] = useState('ALL');
  // Stock movement modal
  const [movePart, setMovePart] = useState<null | SparePartItem>(null);
  const [moveMode, setMoveMode] = useState<'ISSUE' | 'RECEIPT'>('RECEIPT');

  const query = useQuery({
    queryKey: ['erp', 'parts', search],
    queryFn: () =>
      executeRequest<PaginatedData<SparePartItem>>(() =>
        apiClient.get('/erp/parts', {
          params: { page: 1, limit: 50, search: search || undefined },
        }),
      ),
  });
  const warehousesQuery = useQuery({
    enabled: Boolean(movePart),
    queryKey: ['erp', 'warehouses', 'parts'],
    queryFn: () => listWarehouses({ page: 1, limit: 50, type: 'SPARE_PARTS' }),
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['erp', 'parts'] });

  const createMut = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Lỗi thêm phụ tùng'),
    mutationFn: () =>
      createSparePart({
        sku,
        name,
        unit,
        costPrice: Number(costPrice),
        unitPrice: Number(unitPrice),
        minStockLevel: Number(minStock) || 5,
      }),
    onSuccess: () => {
      toast.success('Đã thêm phụ tùng mới');
      setPartOpen(false);
      setSku('');
      setName('');
      setCostPrice('');
      setUnitPrice('');
      refresh();
    },
  });

  const moveMut = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Lỗi giao dịch kho'),
    mutationFn: () =>
      moveMode === 'RECEIPT'
        ? receivePartStock({
            warehouseId,
            partId: movePart!.id,
            note: note || undefined,
            quantity: Number(quantity),
          })
        : issuePartStock({
            warehouseId,
            partId: movePart!.id,
            note: note || undefined,
            quantity: Number(quantity),
          }),
    onSuccess: () => {
      toast.success(moveMode === 'RECEIPT' ? 'Đã nhập kho phụ tùng' : 'Đã xuất kho phụ tùng');
      setMovePart(null);
      setQuantity('1');
      setNote('');
      refresh();
    },
  });

  const allParts = query.data?.items ?? [];
  const lowStockCount = allParts.filter((p) => p.isLowStock).length;
  const totalQty = allParts.reduce((s, p) => s + Number(p.totalStock || 0), 0);
  const totalStockValue = allParts.reduce(
    (s, p) => s + Number(p.totalStock || 0) * Number(p.costPrice || 0),
    0,
  );
  const filteredParts = stockFilter === 'LOW' ? allParts.filter((p) => p.isLowStock) : allParts;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kho phụ tùng"
        icon={<Wrench className="size-5" />}
        description="Quản lý danh mục phụ tùng, nhập/xuất kho chống âm và cảnh báo dưới định mức."
        actions={
          <Dialog open={partOpen} onOpenChange={setPartOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="size-4" />
                Thêm phụ tùng
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>Thêm mã phụ tùng mới</DialogTitle>
                <DialogDescription>
                  Khai báo mã SKU, đơn giá và định mức tồn kho tối thiểu.
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-3 py-2">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <Label>SKU *</Label>
                    <Input
                      value={sku}
                      className="font-mono"
                      placeholder="VD: PT-OIL-001"
                      onChange={(e) => setSku(e.target.value)}
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Đơn vị</Label>
                    <Input value={unit} onChange={(e) => setUnit(e.target.value)} />
                  </div>
                </div>
                <div className="grid gap-1.5">
                  <Label>Tên phụ tùng *</Label>
                  <Input
                    value={name}
                    placeholder="VD: Lọc dầu động cơ Toyota"
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="grid gap-1.5">
                    <Label>Giá vốn *</Label>
                    <Input
                      type="number"
                      value={costPrice}
                      onChange={(e) => setCostPrice(e.target.value)}
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Giá bán *</Label>
                    <Input
                      type="number"
                      value={unitPrice}
                      onChange={(e) => setUnitPrice(e.target.value)}
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Định mức min</Label>
                    <Input
                      type="number"
                      value={minStock}
                      onChange={(e) => setMinStock(e.target.value)}
                    />
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setPartOpen(false)}>
                  Hủy
                </Button>
                <Button
                  onClick={() => createMut.mutate()}
                  disabled={
                    !sku.trim() || !name.trim() || !costPrice || !unitPrice || createMut.isPending
                  }
                >
                  {createMut.isPending && <ErpSubmitSpinner />}
                  Lưu phụ tùng
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        }
      />

      {/* KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <ErpStatCard
          tone="primary"
          label="Tổng mã SKU"
          icon={<Wrench className="size-4" />}
          value={query.data?.meta?.total ?? allParts.length}
        />
        <ErpStatCard
          value={lowStockCount}
          label="Cảnh báo sắp hết"
          sub="Dưới định mức tối thiểu"
          icon={<AlertTriangle className="size-4" />}
          tone={lowStockCount > 0 ? 'danger' : 'success'}
        />
        <ErpStatCard
          tone="info"
          label="Tổng số lượng tồn"
          sub="Tất cả kho phụ tùng"
          icon={<Boxes className="size-4" />}
          value={totalQty.toLocaleString('vi-VN')}
        />
        <ErpStatCard
          tone="success"
          label="Giá trị tồn (giá vốn)"
          value={formatVnd(totalStockValue)}
          icon={<Wallet className="size-4" />}
        />
      </div>

      {/* Stock Movement Modal */}
      <Dialog open={Boolean(movePart)} onOpenChange={(o) => !o && setMovePart(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {moveMode === 'RECEIPT' ? 'Nhập kho phụ tùng' : 'Xuất kho phụ tùng'}
            </DialogTitle>
            <DialogDescription>
              {movePart?.sku} — {movePart?.name} (Tồn hiện tại: {movePart?.totalStock}{' '}
              {movePart?.unit})
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div className="grid gap-1.5">
              <Label>Kho phụ tùng *</Label>
              <Select value={warehouseId} onValueChange={setWarehouseId}>
                <SelectTrigger>
                  <SelectValue placeholder="Chọn kho" />
                </SelectTrigger>
                <SelectContent>
                  {warehousesQuery.data?.items.map((w) => (
                    <SelectItem key={w.id} value={w.id}>
                      {w.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label>Số lượng *</Label>
              <Input type="number" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label>Ghi chú</Label>
              <Input value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMovePart(null)}>
              Hủy
            </Button>
            <Button
              onClick={() => moveMut.mutate()}
              disabled={!warehouseId || !quantity || moveMut.isPending}
            >
              {moveMut.isPending && <ErpSubmitSpinner />}
              Xác nhận
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Card className="gap-0 overflow-hidden py-0">
        <ErpToolbar countLabel="mã phụ tùng" count={filteredParts.length}>
          <SearchInput
            value={search}
            className="w-60"
            onChange={setSearch}
            clearLabel="Xóa tìm kiếm"
            onClear={() => setSearch('')}
            placeholder="Tìm SKU, tên phụ tùng..."
          />
          <ErpFilterPills
            value={stockFilter}
            onChange={setStockFilter}
            options={[
              { value: 'ALL', label: 'Tất cả', count: allParts.length },
              { value: 'LOW', count: lowStockCount, label: 'Sắp hết hàng' },
            ]}
          />
        </ErpToolbar>
        <CardContent className="p-0">
          {query.isLoading ? (
            <ErpTableSkeleton cols={7} rows={6} />
          ) : query.isError ? (
            <div className="p-6">
              <ErrorState
                retryLabel="Thử lại"
                onRetry={() => query.refetch()}
                title="Không tải được kho phụ tùng"
              />
            </div>
          ) : !filteredParts.length ? (
            <EmptyState
              icon={<Wrench className="size-5" />}
              description="Thêm mã phụ tùng mới để bắt đầu quản lý nhập/xuất kho."
              title={
                stockFilter === 'LOW'
                  ? 'Không có phụ tùng nào dưới định mức'
                  : 'Chưa có phụ tùng nào'
              }
              action={
                stockFilter === 'LOW' ? (
                  <Button size="sm" variant="outline" onClick={() => setStockFilter('ALL')}>
                    Xem tất cả
                  </Button>
                ) : (
                  <Button size="sm" onClick={() => setPartOpen(true)}>
                    <Plus className="size-4" />
                    Thêm phụ tùng
                  </Button>
                )
              }
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/35 hover:bg-muted/35">
                  <TableHead>SKU</TableHead>
                  <TableHead>Tên phụ tùng</TableHead>
                  <TableHead>Nhóm</TableHead>
                  <TableHead className="text-right">Giá bán</TableHead>
                  <TableHead className="min-w-[140px] text-right">Tồn kho / Định mức</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredParts.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="text-muted-foreground font-mono text-xs font-medium">
                      {p.sku}
                    </TableCell>
                    <TableCell className="font-medium">{p.name}</TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {p.category?.name ?? '—'}
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {formatVnd(p.unitPrice)}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="space-y-1">
                        <div className="text-xs font-semibold tabular-nums">
                          {p.totalStock}{' '}
                          <span className="text-muted-foreground font-normal">
                            / {p.minStockLevel} {p.unit}
                          </span>
                        </div>
                        <ErpProgressBar
                          value={p.totalStock}
                          tone={p.isLowStock ? 'danger' : 'success'}
                          max={Math.max(p.minStockLevel * 2, p.totalStock, 1)}
                        />
                      </div>
                    </TableCell>
                    <TableCell>
                      {p.isLowStock ? (
                        <ErpStatusBadge softDanger label="Sắp hết" />
                      ) : (
                        <ErpStatusBadge label="Ổn định" variant="success" />
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setMoveMode('RECEIPT');
                            setMovePart(p);
                          }}
                        >
                          <ArrowDownLeft className="size-3.5 text-emerald-600" />
                          Nhập
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setMoveMode('ISSUE');
                            setMovePart(p);
                          }}
                        >
                          <ArrowUpRight className="size-3.5 text-amber-600" />
                          Xuất
                        </Button>
                      </div>
                    </TableCell>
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
