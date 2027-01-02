'use client';

import { toast } from 'sonner';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Car, Plus, Boxes, Clock, History, CheckCircle2, ArrowLeftRight } from 'lucide-react';

import {
  listVehicleUnits,
  receiveVehicleUnit,
  listVehicleTransfers,
  approveVehicleTransfer,
  receiveVehicleTransfer,
  requestVehicleTransfer,
  dispatchVehicleTransfer,
  listInventoryTransactions,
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
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import {
  ErpToolbar,
  ErpStatCard,
  ErpFilterPills,
  ErpStatusBadge,
  ErpSubmitSpinner,
  ErpTableSkeleton,
} from '@/app/(private)/erp/_components/erp-ui';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { SearchInput } from '@/components/ui/search-input';
import { formatVnd, formatDate } from '@/lib/formatting/formatters';
import { listWarehouses, listVehicleVersions } from '@/services/erp';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { Tabs, TabsList, TabsContent, TabsTrigger } from '@/components/ui/tabs';

const VEHICLE_STATUS_LABELS: Record<string, string> = {
  SOLD: 'Đã bán',
  RESERVED: 'Đã giữ chỗ',
  DELIVERED: 'Đã bàn giao',
  IN_STOCK: 'Sẵn sàng bán',
  PRE_DELIVERY: 'Chờ giao xe',
  IN_TRANSIT: 'Đang điều chuyển',
};

const VEHICLE_STATUS_VARIANT: Record<
  string,
  'info' | 'outline' | 'success' | 'warning' | 'secondary'
> = {
  SOLD: 'secondary',
  IN_TRANSIT: 'info',
  IN_STOCK: 'success',
  RESERVED: 'warning',
  PRE_DELIVERY: 'info',
  DELIVERED: 'secondary',
};

const TX_TYPE_LABELS: Record<string, string> = {
  SALE: 'Bán xe',
  RESERVE: 'Giữ xe',
  RECEIPT: 'Nhập kho',
  DELIVERY: 'Bàn giao xe',
  ADJUSTMENT: 'Điều chỉnh',
  TRANSFER_IN: 'Nhận điều chuyển',
  TRANSFER_OUT: 'Xuất điều chuyển',
  CANCEL_RESTORE: 'Hoàn kho hủy đơn',
  RELEASE_RESERVATION: 'Hủy giữ chỗ',
};

const TX_TYPE_VARIANT: Record<string, 'info' | 'outline' | 'success' | 'warning' | 'secondary'> = {
  DELIVERY: 'info',
  SALE: 'secondary',
  RECEIPT: 'success',
  RESERVE: 'warning',
  ADJUSTMENT: 'outline',
  CANCEL_RESTORE: 'info',
  TRANSFER_IN: 'success',
  TRANSFER_OUT: 'warning',
  RELEASE_RESERVATION: 'outline',
};

const TRANSFER_STATUS_LABELS: Record<string, string> = {
  CANCELLED: 'Đã hủy',
  APPROVED: 'Đã duyệt',
  COMPLETED: 'Hoàn tất',
  REQUESTED: 'Chờ duyệt',
  IN_TRANSIT: 'Đang vận chuyển',
};

const TRANSFER_STATUS_VARIANT: Record<
  string,
  'info' | 'outline' | 'success' | 'warning' | 'destructive'
> = {
  APPROVED: 'info',
  IN_TRANSIT: 'info',
  COMPLETED: 'success',
  REQUESTED: 'warning',
  CANCELLED: 'destructive',
};

export default function ErpInventoryPage() {
  const queryClient = useQueryClient();

  const [vin, setVin] = useState('');
  const [notes, setNotes] = useState('');
  const [search, setSearch] = useState('');
  const [year, setYear] = useState('2026');
  // Transfer modal
  const [txfOpen, setTxfOpen] = useState(false);
  const [txfReason, setTxfReason] = useState('');
  const [txfUnitId, setTxfUnitId] = useState('');
  const [versionId, setVersionId] = useState('');
  // Receive vehicle modal
  const [recvOpen, setRecvOpen] = useState(false);
  const [warehouseId, setWarehouseId] = useState('');
  const [engineNumber, setEngineNumber] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [txfToWarehouseId, setTxfToWarehouseId] = useState('');

  const versionsQuery = useQuery({
    enabled: recvOpen,
    queryKey: ['erp', 'catalog', 'versions', 'select'],
    queryFn: () => listVehicleVersions({ page: 1, limit: 50 }),
  });
  const transfersQuery = useQuery({
    queryKey: ['erp', 'inventory', 'transfers'],
    queryFn: () => listVehicleTransfers({ page: 1, limit: 50 }),
  });
  const txQuery = useQuery({
    queryKey: ['erp', 'inventory', 'transactions'],
    queryFn: () => listInventoryTransactions({ page: 1, limit: 50 }),
  });
  const warehousesQuery = useQuery({
    enabled: recvOpen || txfOpen,
    queryKey: ['erp', 'warehouses', 'select'],
    queryFn: () => listWarehouses({ page: 1, limit: 50, type: 'VEHICLE' }),
  });
  const unitsQuery = useQuery({
    queryKey: ['erp', 'inventory', 'vehicles', search],
    queryFn: () => listVehicleUnits({ page: 1, limit: 50, search: search || undefined }),
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['erp', 'inventory'] });

  const recvMut = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Lỗi nhập xe'),
    mutationFn: () =>
      receiveVehicleUnit({
        vin,
        versionId,
        warehouseId,
        notes: notes || undefined,
        manufactureYear: Number(year),
        purchasePrice: Number(purchasePrice),
        engineNumber: engineNumber || undefined,
      }),
    onSuccess: () => {
      toast.success('Đã nhập xe mới vào kho');
      setRecvOpen(false);
      setVin('');
      setEngineNumber('');
      setPurchasePrice('');
      setNotes('');
      refresh();
    },
  });

  const reqTxfMut = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Lỗi tạo điều chuyển'),
    mutationFn: () =>
      requestVehicleTransfer({
        vehicleUnitId: txfUnitId,
        reason: txfReason || undefined,
        toWarehouseId: txfToWarehouseId,
      }),
    onSuccess: () => {
      toast.success('Đã tạo phiếu điều chuyển kho');
      setTxfOpen(false);
      setTxfUnitId('');
      setTxfToWarehouseId('');
      setTxfReason('');
      refresh();
    },
  });

  const approveTxfMut = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Lỗi duyệt'),
    mutationFn: (id: string) => approveVehicleTransfer(id),
    onSuccess: () => {
      toast.success('Đã duyệt phiếu điều chuyển');
      refresh();
    },
  });

  const dispatchTxfMut = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Lỗi xuất kho'),
    mutationFn: (id: string) => dispatchVehicleTransfer(id),
    onSuccess: () => {
      toast.success('Đã xuất kho điều chuyển (IN_TRANSIT)');
      refresh();
    },
  });

  const receiveTxfMut = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Lỗi nhận xe'),
    mutationFn: (id: string) => receiveVehicleTransfer(id),
    onSuccess: () => {
      toast.success('Đã nhận xe tại kho đích (IN_STOCK)');
      refresh();
    },
  });

  const allUnits = unitsQuery.data?.items ?? [];
  const allTransfers = transfersQuery.data?.items ?? [];
  const allTxs = txQuery.data?.items ?? [];
  const inStockUnits = allUnits.filter((u) => u.status === 'IN_STOCK');
  const reservedUnits = allUnits.filter((u) => u.status === 'RESERVED');
  const preDeliveryUnits = allUnits.filter((u) => u.status === 'PRE_DELIVERY');
  const filteredUnits =
    statusFilter === 'ALL' ? allUnits : allUnits.filter((u) => u.status === statusFilter);
  const totalValue = inStockUnits.reduce((acc, u) => acc + Number(u.purchasePrice || 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kho xe vật lý (VIN)"
        icon={<Boxes className="size-5" />}
        description="Theo dõi từng xe theo số VIN duy nhất, vị trí kho, điều chuyển và lịch sử giao dịch."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Dialog open={txfOpen} onOpenChange={setTxfOpen}>
              <DialogTrigger asChild>
                <Button size="sm" variant="outline">
                  <ArrowLeftRight className="size-4" />
                  Điều chuyển
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                  <DialogTitle>Tạo phiếu điều chuyển kho xe</DialogTitle>
                  <DialogDescription>
                    Điều chuyển xe sẵn sàng bán giữa các kho xe của đại lý.
                  </DialogDescription>
                </DialogHeader>
                <div className="grid gap-3 py-2">
                  <div className="grid gap-1.5">
                    <Label>Xe cần điều chuyển (IN_STOCK) *</Label>
                    <Select value={txfUnitId} onValueChange={setTxfUnitId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Chọn xe theo VIN" />
                      </SelectTrigger>
                      <SelectContent>
                        {inStockUnits.map((u) => (
                          <SelectItem key={u.id} value={u.id}>
                            {u.vin} — {u.warehouse.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Kho đích *</Label>
                    <Select value={txfToWarehouseId} onValueChange={setTxfToWarehouseId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Chọn kho đích" />
                      </SelectTrigger>
                      <SelectContent>
                        {warehousesQuery.data?.items.map((w) => (
                          <SelectItem key={w.id} value={w.id}>
                            {w.code} — {w.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Lý do điều chuyển</Label>
                    <Textarea value={txfReason} onChange={(e) => setTxfReason(e.target.value)} />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setTxfOpen(false)}>
                    Hủy
                  </Button>
                  <Button
                    onClick={() => reqTxfMut.mutate()}
                    disabled={!txfUnitId || !txfToWarehouseId || reqTxfMut.isPending}
                  >
                    {reqTxfMut.isPending && <ErpSubmitSpinner />}
                    Tạo phiếu
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            <Dialog open={recvOpen} onOpenChange={setRecvOpen}>
              <DialogTrigger asChild>
                <Button size="sm">
                  <Plus className="size-4" />
                  Nhập xe (VIN)
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                  <DialogTitle>Nhập xe mới vào kho</DialogTitle>
                  <DialogDescription>
                    Ghi nhận xe vật lý với số VIN duy nhất vào kho xe.
                  </DialogDescription>
                </DialogHeader>
                <div className="grid gap-3 py-2">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="grid gap-1.5">
                      <Label>Số VIN (duy nhất) *</Label>
                      <Input
                        value={vin}
                        className="font-mono"
                        placeholder="VD: RL4TEST202700001"
                        onChange={(e) => setVin(e.target.value)}
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label>Số máy</Label>
                      <Input
                        value={engineNumber}
                        className="font-mono"
                        onChange={(e) => setEngineNumber(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Phiên bản xe *</Label>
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
                  <div className="grid gap-1.5">
                    <Label>Kho nhập *</Label>
                    <Select value={warehouseId} onValueChange={setWarehouseId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Chọn kho xe" />
                      </SelectTrigger>
                      <SelectContent>
                        {warehousesQuery.data?.items.map((w) => (
                          <SelectItem key={w.id} value={w.id}>
                            {w.code} — {w.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="grid gap-1.5">
                      <Label>Năm sản xuất *</Label>
                      <Input value={year} type="number" onChange={(e) => setYear(e.target.value)} />
                    </div>
                    <div className="grid gap-1.5">
                      <Label>Giá nhập (VND) *</Label>
                      <Input
                        type="number"
                        value={purchasePrice}
                        onChange={(e) => setPurchasePrice(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Ghi chú</Label>
                    <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setRecvOpen(false)}>
                    Hủy
                  </Button>
                  <Button
                    onClick={() => recvMut.mutate()}
                    disabled={
                      !vin.trim() ||
                      !versionId ||
                      !warehouseId ||
                      !purchasePrice ||
                      recvMut.isPending
                    }
                  >
                    {recvMut.isPending && <ErpSubmitSpinner />}
                    {recvMut.isPending ? 'Đang nhập...' : 'Xác nhận nhập kho'}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        }
      />

      {/* KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <ErpStatCard
          tone="primary"
          label="Tổng xe tồn kho"
          icon={<Car className="size-4" />}
          sub={`Đang hiển thị ${allUnits.length} xe`}
          value={unitsQuery.data?.meta?.total ?? allUnits.length}
        />
        <ErpStatCard
          tone="success"
          label="Sẵn sàng bán"
          value={inStockUnits.length}
          sub={`Giá trị: ${formatVnd(totalValue)}`}
          icon={<CheckCircle2 className="size-4" />}
        />
        <ErpStatCard
          tone="warning"
          label="Đã giữ chỗ"
          value={reservedUnits.length}
          sub="Đang khóa theo đơn hàng"
          icon={<Clock className="size-4" />}
        />
        <ErpStatCard
          tone="info"
          label="Chờ giao / Điều chuyển"
          value={preDeliveryUnits.length}
          icon={<ArrowLeftRight className="size-4" />}
          sub={`Phiếu điều chuyển: ${allTransfers.length}`}
        />
      </div>

      <Tabs className="space-y-4" defaultValue="vehicles">
        <TabsList>
          <TabsTrigger value="vehicles" className="gap-1.5">
            <Boxes className="size-4" />
            Tồn kho xe
            <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-[10px] tabular-nums">
              {allUnits.length}
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="transfers" className="gap-1.5">
            <ArrowLeftRight className="size-4" />
            Điều chuyển kho
            <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-[10px] tabular-nums">
              {allTransfers.length}
            </Badge>
          </TabsTrigger>
          <TabsTrigger className="gap-1.5" value="transactions">
            <History className="size-4" />
            Lịch sử giao dịch
            <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-[10px] tabular-nums">
              {allTxs.length}
            </Badge>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="vehicles">
          <Card className="gap-0 overflow-hidden py-0">
            <ErpToolbar countLabel="xe" count={filteredUnits.length}>
              <SearchInput
                value={search}
                className="w-60"
                onChange={setSearch}
                clearLabel="Xóa tìm kiếm"
                onClear={() => setSearch('')}
                placeholder="Tìm số VIN, số máy, dòng xe..."
              />
              <ErpFilterPills
                value={statusFilter}
                onChange={setStatusFilter}
                options={[
                  { value: 'ALL', label: 'Tất cả', count: allUnits.length },
                  { label: 'Sẵn sàng', value: 'IN_STOCK', count: inStockUnits.length },
                  { label: 'Giữ chỗ', value: 'RESERVED', count: reservedUnits.length },
                  { label: 'Chờ giao', value: 'PRE_DELIVERY', count: preDeliveryUnits.length },
                  {
                    value: 'IN_TRANSIT',
                    label: 'Đang chuyển',
                    count: allUnits.filter((u) => u.status === 'IN_TRANSIT').length,
                  },
                ]}
              />
            </ErpToolbar>
            <CardContent className="p-0">
              {unitsQuery.isLoading ? (
                <ErpTableSkeleton cols={6} rows={6} />
              ) : unitsQuery.isError ? (
                <div className="p-6">
                  <ErrorState
                    retryLabel="Thử lại"
                    title="Không tải được tồn kho xe"
                    onRetry={() => unitsQuery.refetch()}
                  />
                </div>
              ) : !filteredUnits.length ? (
                <EmptyState
                  icon={<Boxes className="size-5" />}
                  description="Nhập xe vật lý mới theo số VIN để bắt đầu quản lý tồn kho."
                  title={
                    search || statusFilter !== 'ALL'
                      ? 'Không có xe phù hợp'
                      : 'Chưa có xe nào trong kho'
                  }
                  action={
                    <Button size="sm" onClick={() => setRecvOpen(true)}>
                      <Plus className="size-4" />
                      Nhập xe (VIN)
                    </Button>
                  }
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/35 hover:bg-muted/35">
                      <TableHead>Số VIN</TableHead>
                      <TableHead>Xe & Phiên bản</TableHead>
                      <TableHead>Kho lưu trữ</TableHead>
                      <TableHead>Màu sắc</TableHead>
                      <TableHead className="text-right">Giá nhập</TableHead>
                      <TableHead>Trạng thái</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredUnits.map((u) => (
                      <TableRow key={u.id}>
                        <TableCell className="font-mono text-xs font-semibold">{u.vin}</TableCell>
                        <TableCell>
                          <div className="font-medium">
                            {u.version.model.brand.name} {u.version.model.name} {u.version.name}
                          </div>
                          <div className="text-muted-foreground text-xs">
                            Năm SX: {u.manufactureYear}
                          </div>
                        </TableCell>
                        <TableCell className="text-sm">{u.warehouse.name}</TableCell>
                        <TableCell className="text-sm">{u.exteriorColor?.name ?? '—'}</TableCell>
                        <TableCell className="text-right font-medium tabular-nums">
                          {formatVnd(u.purchasePrice)}
                        </TableCell>
                        <TableCell>
                          <ErpStatusBadge
                            label={VEHICLE_STATUS_LABELS[u.status] ?? u.status}
                            variant={VEHICLE_STATUS_VARIANT[u.status] ?? 'outline'}
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="transfers">
          <Card className="gap-0 overflow-hidden py-0">
            <ErpToolbar count={allTransfers.length} countLabel="phiếu điều chuyển">
              <span className="text-muted-foreground text-xs">
                Quy trình: Yêu cầu → Phê duyệt → Xuất kho → Xác nhận nhận
              </span>
            </ErpToolbar>
            <CardContent className="p-0">
              {transfersQuery.isLoading ? (
                <ErpTableSkeleton cols={5} rows={5} />
              ) : !allTransfers.length ? (
                <EmptyState
                  title="Chưa có phiếu điều chuyển kho nào"
                  icon={<ArrowLeftRight className="size-5" />}
                  description="Tạo phiếu điều chuyển khi cần chuyển xe giữa showroom và kho bãi."
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/35 hover:bg-muted/35">
                      <TableHead>Mã phiếu</TableHead>
                      <TableHead>Số VIN</TableHead>
                      <TableHead>Lộ trình kho</TableHead>
                      <TableHead>Trạng thái</TableHead>
                      <TableHead className="text-right">Thao tác</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {allTransfers.map((tf) => (
                      <TableRow key={tf.id}>
                        <TableCell className="text-muted-foreground font-mono text-xs">
                          {tf.transferCode}
                        </TableCell>
                        <TableCell className="font-mono text-xs font-medium">
                          {tf.vehicleUnit.vin}
                        </TableCell>
                        <TableCell>
                          <div className="inline-flex items-center gap-1.5 text-xs">
                            <span className="bg-muted rounded px-2 py-0.5 font-medium">
                              {tf.fromWarehouse.name}
                            </span>
                            <ArrowLeftRight className="text-muted-foreground size-3.5" />
                            <span className="bg-primary/10 text-primary rounded px-2 py-0.5 font-medium">
                              {tf.toWarehouse.name}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <ErpStatusBadge
                            softDanger={tf.status === 'CANCELLED'}
                            label={TRANSFER_STATUS_LABELS[tf.status] ?? tf.status}
                            variant={TRANSFER_STATUS_VARIANT[tf.status] ?? 'outline'}
                          />
                        </TableCell>
                        <TableCell className="text-right">
                          {tf.status === 'REQUESTED' && (
                            <Button size="sm" onClick={() => approveTxfMut.mutate(tf.id)}>
                              Duyệt
                            </Button>
                          )}
                          {tf.status === 'APPROVED' && (
                            <Button size="sm" onClick={() => dispatchTxfMut.mutate(tf.id)}>
                              Xuất kho
                            </Button>
                          )}
                          {tf.status === 'IN_TRANSIT' && (
                            <Button size="sm" onClick={() => receiveTxfMut.mutate(tf.id)}>
                              Xác nhận nhận
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="transactions">
          <Card className="gap-0 overflow-hidden py-0">
            <ErpToolbar count={allTxs.length} countLabel="giao dịch">
              <span className="text-muted-foreground text-xs">
                Nhật ký biến động tồn kho xe theo thời gian thực
              </span>
            </ErpToolbar>
            <CardContent className="p-0">
              {txQuery.isLoading ? (
                <ErpTableSkeleton cols={6} rows={6} />
              ) : !allTxs.length ? (
                <EmptyState
                  title="Chưa có giao dịch kho nào"
                  icon={<History className="size-5" />}
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/35 hover:bg-muted/35">
                      <TableHead>Mã GD</TableHead>
                      <TableHead>Số VIN</TableHead>
                      <TableHead>Loại giao dịch</TableHead>
                      <TableHead>Kho</TableHead>
                      <TableHead>Ghi chú</TableHead>
                      <TableHead>Thời gian</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {allTxs.map((t) => (
                      <TableRow key={t.id}>
                        <TableCell className="text-muted-foreground font-mono text-xs">
                          {t.transactionCode}
                        </TableCell>
                        <TableCell className="font-mono text-xs font-medium">
                          {t.vehicleUnit.vin}
                        </TableCell>
                        <TableCell>
                          <ErpStatusBadge
                            dot={false}
                            label={TX_TYPE_LABELS[t.type] ?? t.type}
                            variant={TX_TYPE_VARIANT[t.type] ?? 'outline'}
                          />
                        </TableCell>
                        <TableCell className="text-sm">{t.warehouse.name}</TableCell>
                        <TableCell className="text-muted-foreground text-xs">
                          {t.note ?? '—'}
                        </TableCell>
                        <TableCell className="text-muted-foreground text-xs tabular-nums">
                          {formatDate(t.createdAt, 'vi')}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
