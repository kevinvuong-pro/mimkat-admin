'use client';

import { toast } from 'sonner';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Clock, Wallet, PackageCheck, ShoppingCart } from 'lucide-react';

import {
  listPurchaseOrders,
  createPurchaseOrder,
  submitPurchaseOrder,
  approvePurchaseOrder,
  receivePurchaseOrderVehicles,
} from '@/services/erp-ops';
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
import {
  ErpToolbar,
  ErpStatCard,
  ErpFilterPills,
  ErpProgressBar,
  ErpStatusBadge,
  ErpSubmitSpinner,
  ErpTableSkeleton,
} from '@/app/(private)/erp/_components/erp-ui';
import { Textarea } from '@/components/ui/textarea';
import { formatVnd } from '@/lib/formatting/formatters';
import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { SearchInput } from '@/components/ui/search-input';
import type { ErpPurchaseOrder } from '@/types/api/erp-ops';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { listSuppliers, listWarehouses, listVehicleVersions } from '@/services/erp';

const PO_STATUS_LABELS: Record<string, string> = {
  CANCELLED: 'Đã hủy',
  COMPLETED: 'Hoàn tất',
  APPROVAL: 'Chờ phê duyệt',
  RECEIVING: 'Đang nhận xe',
  PURCHASE_REQUEST: 'Đề nghị mua',
  PURCHASE_ORDER: 'Đã duyệt đặt mua',
};

const PO_STATUS_VARIANT: Record<
  string,
  'info' | 'outline' | 'success' | 'warning' | 'secondary' | 'destructive'
> = {
  RECEIVING: 'info',
  APPROVAL: 'warning',
  COMPLETED: 'success',
  PURCHASE_ORDER: 'info',
  CANCELLED: 'destructive',
  PURCHASE_REQUEST: 'secondary',
};

export default function ErpProcurementPage() {
  const queryClient = useQueryClient();

  const [notes, setNotes] = useState('');
  const [search, setSearch] = useState('');
  const [recvVin, setRecvVin] = useState('');
  // Create PO modal
  const [poOpen, setPoOpen] = useState(false);
  const [unitCost, setUnitCost] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [versionId, setVersionId] = useState('');
  const [recvItemId, setRecvItemId] = useState('');
  const [recvYear, setRecvYear] = useState('2026');
  const [supplierId, setSupplierId] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [recvWarehouseId, setRecvWarehouseId] = useState('');
  // Receive vehicle from PO modal
  const [recvPo, setRecvPo] = useState<null | ErpPurchaseOrder>(null);

  const suppliersQuery = useQuery({
    enabled: poOpen,
    queryKey: ['erp', 'suppliers', 'select'],
    queryFn: () => listSuppliers({ page: 1, limit: 50 }),
  });
  const poQuery = useQuery({
    queryKey: ['erp', 'procurement', 'purchase-orders'],
    queryFn: () => listPurchaseOrders({ page: 1, limit: 50 }),
  });
  const versionsQuery = useQuery({
    enabled: poOpen,
    queryKey: ['erp', 'catalog', 'versions', 'select'],
    queryFn: () => listVehicleVersions({ page: 1, limit: 50 }),
  });
  const warehousesQuery = useQuery({
    enabled: Boolean(recvPo),
    queryKey: ['erp', 'warehouses', 'select'],
    queryFn: () => listWarehouses({ page: 1, limit: 50, type: 'VEHICLE' }),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['erp', 'procurement'] });
    queryClient.invalidateQueries({ queryKey: ['erp', 'inventory'] });
  };

  const createPoMut = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Lỗi tạo PO'),
    mutationFn: () =>
      createPurchaseOrder({
        supplierId,
        notes: notes || undefined,
        items: [{ versionId, quantity: Number(quantity), unitCost: Number(unitCost) }],
      }),
    onSuccess: () => {
      toast.success('Đã tạo đề nghị mua hàng (PO)');
      setPoOpen(false);
      setSupplierId('');
      setVersionId('');
      setQuantity('1');
      setUnitCost('');
      setNotes('');
      refresh();
    },
  });

  const submitMutation = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Thao tác thất bại'),
    mutationFn: (id: string) => submitPurchaseOrder(id),
    onSuccess: () => {
      toast.success('Đã gửi duyệt đề nghị mua hàng');
      refresh();
    },
  });

  const approveMutation = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Thao tác thất bại'),
    mutationFn: (id: string) => approvePurchaseOrder(id),
    onSuccess: () => {
      toast.success('Đã phê duyệt đơn mua hàng');
      refresh();
    },
  });

  const receiveMut = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Lỗi nhận xe từ PO'),
    mutationFn: () =>
      receivePurchaseOrderVehicles(recvPo!.id, [
        {
          vin: recvVin,
          warehouseId: recvWarehouseId,
          purchaseOrderItemId: recvItemId,
          manufactureYear: Number(recvYear),
        },
      ]),
    onSuccess: () => {
      toast.success('Đã nhận xe gắn VIN vào kho');
      setRecvPo(null);
      setRecvItemId('');
      setRecvVin('');
      refresh();
    },
  });

  const allPos = poQuery.data?.items ?? [];
  const qSearch = search.trim().toLowerCase();
  const filteredPos = allPos.filter((po) => {
    const matchStatus = statusFilter === 'ALL' || po.status === statusFilter;
    const matchText =
      !qSearch ||
      po.orderCode.toLowerCase().includes(qSearch) ||
      po.supplier.name.toLowerCase().includes(qSearch);
    return matchStatus && matchText;
  });

  const approvalCount = allPos.filter((p) => p.status === 'APPROVAL').length;
  const receivingCount = allPos.filter(
    (p) => p.status === 'PURCHASE_ORDER' || p.status === 'RECEIVING',
  ).length;
  const totalPoValue = allPos
    .filter((p) => p.status !== 'CANCELLED')
    .reduce((acc, p) => acc + Number(p.totalAmount || 0), 0);
  const estPoTotal = (Number(quantity) || 0) * (Number(unitCost) || 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mua hàng & Nhập xe (PO)"
        icon={<ShoppingCart className="size-5" />}
        description="Quy trình đề nghị mua hàng → Phê duyệt → Đặt hàng → Nhập xe gắn số VIN vào kho."
        actions={
          <Dialog open={poOpen} onOpenChange={setPoOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="size-4" />
                Tạo đơn mua (PO)
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>Tạo đề nghị mua hàng</DialogTitle>
                <DialogDescription>
                  Lập đề nghị đặt mua xe từ nhà phân phối hoặc đối tác.
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-3 py-2">
                <div className="grid gap-1.5">
                  <Label>Nhà cung cấp *</Label>
                  <Select value={supplierId} onValueChange={setSupplierId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Chọn nhà cung cấp" />
                    </SelectTrigger>
                    <SelectContent>
                      {suppliersQuery.data?.items.map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.supplierCode} — {s.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-1.5">
                  <Label>Phiên bản xe đặt mua *</Label>
                  <Select value={versionId} onValueChange={setVersionId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Chọn phiên bản" />
                    </SelectTrigger>
                    <SelectContent>
                      {versionsQuery.data?.items.map((v) => (
                        <SelectItem key={v.id} value={v.id}>
                          {v.model.brand.name} {v.model.name} {v.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <Label>Số lượng *</Label>
                    <Input
                      type="number"
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Đơn giá nhập (VND) *</Label>
                    <Input
                      type="number"
                      value={unitCost}
                      onChange={(e) => setUnitCost(e.target.value)}
                    />
                  </div>
                </div>
                {estPoTotal > 0 && (
                  <div className="bg-surface flex items-center justify-between rounded-lg border px-3.5 py-2.5">
                    <span className="text-muted-foreground text-xs">Tổng giá trị đơn mua</span>
                    <span className="text-primary text-base font-bold tabular-nums">
                      {formatVnd(estPoTotal)}
                    </span>
                  </div>
                )}
                <div className="grid gap-1.5">
                  <Label>Ghi chú</Label>
                  <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setPoOpen(false)}>
                  Hủy
                </Button>
                <Button
                  onClick={() => createPoMut.mutate()}
                  disabled={!supplierId || !versionId || !unitCost || createPoMut.isPending}
                >
                  {createPoMut.isPending && <ErpSubmitSpinner />}
                  {createPoMut.isPending ? 'Đang tạo...' : 'Lưu PO'}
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
          label="Tổng đơn mua (PO)"
          icon={<ShoppingCart className="size-4" />}
          value={poQuery.data?.meta?.total ?? allPos.length}
        />
        <ErpStatCard
          label="Chờ phê duyệt"
          value={approvalCount}
          sub="Cần quản lý duyệt"
          icon={<Clock className="size-4" />}
          tone={approvalCount > 0 ? 'warning' : 'success'}
        />
        <ErpStatCard
          tone="info"
          value={receivingCount}
          sub="Sẵn sàng nhập VIN"
          label="Chờ / Đang nhận xe"
          icon={<PackageCheck className="size-4" />}
        />
        <ErpStatCard
          tone="success"
          label="Tổng giá trị mua"
          sub="Không tính đơn đã hủy"
          value={formatVnd(totalPoValue)}
          icon={<Wallet className="size-4" />}
        />
      </div>

      {/* Receive Vehicle from PO Dialog */}
      <Dialog open={Boolean(recvPo)} onOpenChange={(o) => !o && setRecvPo(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Nhận xe từ đơn mua {recvPo?.orderCode}</DialogTitle>
            <DialogDescription>Gắn số VIN và chọn kho nhập để hoàn tất nhận xe.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div className="grid gap-1.5">
              <Label>Dòng xe đặt mua *</Label>
              <Select value={recvItemId} onValueChange={setRecvItemId}>
                <SelectTrigger>
                  <SelectValue placeholder="Chọn dòng xe" />
                </SelectTrigger>
                <SelectContent>
                  {recvPo?.items
                    .filter((i) => i.receivedQuantity < i.quantity)
                    .map((i) => (
                      <SelectItem key={i.id} value={i.id}>
                        {i.version.model.brand.name} {i.version.model.name} (đã nhận{' '}
                        {i.receivedQuantity}/{i.quantity})
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label>Số VIN xe nhập *</Label>
              <Input
                value={recvVin}
                className="font-mono"
                placeholder="VD: RL4PO202700001"
                onChange={(e) => setRecvVin(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label>Kho nhập *</Label>
                <Select value={recvWarehouseId} onValueChange={setRecvWarehouseId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Chọn kho xe" />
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
                <Label>Năm SX *</Label>
                <Input
                  type="number"
                  value={recvYear}
                  onChange={(e) => setRecvYear(e.target.value)}
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRecvPo(null)}>
              Hủy
            </Button>
            <Button
              onClick={() => receiveMut.mutate()}
              disabled={!recvItemId || !recvVin.trim() || !recvWarehouseId || receiveMut.isPending}
            >
              {receiveMut.isPending && <ErpSubmitSpinner />}
              {receiveMut.isPending ? 'Đang nhập...' : 'Xác nhận nhập xe'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Card className="gap-0 overflow-hidden py-0">
        <ErpToolbar countLabel="đơn PO" count={filteredPos.length}>
          <SearchInput
            value={search}
            className="w-60"
            onChange={setSearch}
            clearLabel="Xóa tìm kiếm"
            onClear={() => setSearch('')}
            placeholder="Tìm mã PO, nhà cung cấp..."
          />
          <ErpFilterPills
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'ALL', label: 'Tất cả', count: allPos.length },
              {
                label: 'Đề nghị mua',
                value: 'PURCHASE_REQUEST',
                count: allPos.filter((p) => p.status === 'PURCHASE_REQUEST').length,
              },
              { value: 'APPROVAL', label: 'Chờ duyệt', count: approvalCount },
              {
                label: 'Đang nhận',
                value: 'RECEIVING',
                count: allPos.filter((p) => p.status === 'RECEIVING').length,
              },
              {
                label: 'Hoàn tất',
                value: 'COMPLETED',
                count: allPos.filter((p) => p.status === 'COMPLETED').length,
              },
            ]}
          />
        </ErpToolbar>
        <CardContent className="p-0">
          {poQuery.isLoading ? (
            <ErpTableSkeleton cols={6} rows={6} />
          ) : poQuery.isError ? (
            <div className="p-6">
              <ErrorState
                retryLabel="Thử lại"
                onRetry={() => poQuery.refetch()}
                title="Không tải được đơn mua hàng"
              />
            </div>
          ) : !filteredPos.length ? (
            <EmptyState
              icon={<ShoppingCart className="size-5" />}
              description="Tạo đề nghị mua hàng mới để bổ sung tồn kho xe."
              title={
                search || statusFilter !== 'ALL'
                  ? 'Không tìm thấy đơn PO phù hợp'
                  : 'Chưa có đơn mua hàng nào'
              }
              action={
                <Button size="sm" onClick={() => setPoOpen(true)}>
                  <Plus className="size-4" />
                  Tạo đơn mua (PO)
                </Button>
              }
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/35 hover:bg-muted/35">
                  <TableHead>Mã PO</TableHead>
                  <TableHead>Nhà cung cấp</TableHead>
                  <TableHead className="min-w-[220px]">Chi tiết & Tiến độ nhận</TableHead>
                  <TableHead className="text-right">Tổng tiền</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredPos.map((po) => {
                  const totalQty = po.items.reduce((s, i) => s + i.quantity, 0);
                  const totalRecv = po.items.reduce((s, i) => s + i.receivedQuantity, 0);
                  return (
                    <TableRow key={po.id}>
                      <TableCell className="text-muted-foreground font-mono text-xs font-semibold">
                        {po.orderCode}
                      </TableCell>
                      <TableCell className="font-medium">{po.supplier.name}</TableCell>
                      <TableCell className="text-xs">
                        <div className="space-y-1.5">
                          {po.items.map((i) => (
                            <div key={i.id} className="flex items-center justify-between gap-2">
                              <span className="truncate font-medium">
                                {i.version.model.brand.name} {i.version.model.name} {i.version.name}
                              </span>
                              <span className="text-muted-foreground shrink-0 tabular-nums">
                                {i.receivedQuantity}/{i.quantity}
                              </span>
                            </div>
                          ))}
                          <ErpProgressBar
                            max={totalQty}
                            value={totalRecv}
                            tone={totalRecv >= totalQty ? 'success' : 'info'}
                          />
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">
                        {formatVnd(po.totalAmount)}
                      </TableCell>
                      <TableCell>
                        <ErpStatusBadge
                          softDanger={po.status === 'CANCELLED'}
                          label={PO_STATUS_LABELS[po.status] ?? po.status}
                          variant={PO_STATUS_VARIANT[po.status] ?? 'outline'}
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        {po.status === 'PURCHASE_REQUEST' && (
                          <Button size="sm" onClick={() => submitMutation.mutate(po.id)}>
                            Gửi duyệt
                          </Button>
                        )}
                        {po.status === 'APPROVAL' && (
                          <Button size="sm" onClick={() => approveMutation.mutate(po.id)}>
                            Phê duyệt
                          </Button>
                        )}
                        {(po.status === 'PURCHASE_ORDER' || po.status === 'RECEIVING') && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setRecvPo(po);
                              const pending = po.items.find((i) => i.receivedQuantity < i.quantity);
                              if (pending) setRecvItemId(pending.id);
                            }}
                          >
                            Nhận xe (VIN)
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
