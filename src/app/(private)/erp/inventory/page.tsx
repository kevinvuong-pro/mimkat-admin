'use client';

import { toast } from 'sonner';
import { useState } from 'react';
import { Plus, Boxes, History, ArrowLeftRight } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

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
import { Skeleton } from '@/components/ui/skeleton';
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

const TRANSFER_STATUS_LABELS: Record<string, string> = {
  CANCELLED: 'Đã hủy',
  APPROVED: 'Đã duyệt',
  COMPLETED: 'Hoàn tất',
  REQUESTED: 'Chờ duyệt',
  IN_TRANSIT: 'Đang vận chuyển',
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

  const inStockUnits = unitsQuery.data?.items.filter((u) => u.status === 'IN_STOCK') ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kho xe vật lý (VIN)"
        icon={<Boxes className="size-5" />}
        description="Theo dõi từng xe theo số VIN duy nhất, vị trí kho, điều chuyển và lịch sử giao dịch."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={search}
              className="w-56"
              onChange={setSearch}
              clearLabel="Xóa tìm kiếm"
              onClear={() => setSearch('')}
              placeholder="Tìm số VIN, số máy, dòng xe..."
            />
            <Dialog open={txfOpen} onOpenChange={setTxfOpen}>
              <DialogTrigger asChild>
                <Button size="sm" variant="outline">
                  <ArrowLeftRight className="size-4" />
                  Điều chuyển
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Tạo phiếu điều chuyển kho xe</DialogTitle>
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
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Nhập xe mới vào kho</DialogTitle>
                </DialogHeader>
                <div className="grid gap-3 py-2">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="grid gap-1.5">
                      <Label>Số VIN (duy nhất) *</Label>
                      <Input
                        value={vin}
                        placeholder="VD: RL4TEST202700001"
                        onChange={(e) => setVin(e.target.value)}
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label>Số máy</Label>
                      <Input
                        value={engineNumber}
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
                  <div className="grid grid-cols-2 gap-3">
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
                    {recvMut.isPending ? 'Đang nhập...' : 'Xác nhận nhập kho'}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        }
      />

      <Tabs className="space-y-4" defaultValue="vehicles">
        <TabsList>
          <TabsTrigger value="vehicles" className="gap-1.5">
            <Boxes className="size-4" />
            Tồn kho xe
          </TabsTrigger>
          <TabsTrigger value="transfers" className="gap-1.5">
            <ArrowLeftRight className="size-4" />
            Điều chuyển kho
          </TabsTrigger>
          <TabsTrigger className="gap-1.5" value="transactions">
            <History className="size-4" />
            Lịch sử giao dịch
          </TabsTrigger>
        </TabsList>

        <TabsContent value="vehicles">
          <Card>
            <CardContent className="p-0">
              {unitsQuery.isLoading ? (
                <div className="space-y-2 p-6">
                  <Skeleton className="h-8 w-full" />
                  <Skeleton className="h-8 w-full" />
                </div>
              ) : unitsQuery.isError ? (
                <div className="p-6">
                  <ErrorState
                    retryLabel="Thử lại"
                    title="Không tải được tồn kho xe"
                    onRetry={() => unitsQuery.refetch()}
                  />
                </div>
              ) : !unitsQuery.data?.items.length ? (
                <EmptyState title="Chưa có xe nào trong kho" />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Số VIN</TableHead>
                      <TableHead>Xe & Phiên bản</TableHead>
                      <TableHead>Kho lưu trữ</TableHead>
                      <TableHead>Màu sắc</TableHead>
                      <TableHead className="text-right">Giá nhập</TableHead>
                      <TableHead>Trạng thái</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {unitsQuery.data.items.map((u) => (
                      <TableRow key={u.id}>
                        <TableCell className="font-mono text-xs font-medium">{u.vin}</TableCell>
                        <TableCell>
                          <div className="font-medium">
                            {u.version.model.brand.name} {u.version.model.name} {u.version.name}
                          </div>
                          <div className="text-muted-foreground text-xs">
                            Năm SX: {u.manufactureYear}
                          </div>
                        </TableCell>
                        <TableCell>{u.warehouse.name}</TableCell>
                        <TableCell>{u.exteriorColor?.name ?? '—'}</TableCell>
                        <TableCell className="text-right">{formatVnd(u.purchasePrice)}</TableCell>
                        <TableCell>
                          <Badge variant={u.status === 'IN_STOCK' ? 'default' : 'secondary'}>
                            {VEHICLE_STATUS_LABELS[u.status] ?? u.status}
                          </Badge>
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
          <Card>
            <CardContent className="p-0">
              {transfersQuery.isLoading ? (
                <div className="p-6">
                  <Skeleton className="h-24 w-full" />
                </div>
              ) : !transfersQuery.data?.items.length ? (
                <EmptyState title="Chưa có phiếu điều chuyển kho nào" />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Mã phiếu</TableHead>
                      <TableHead>Số VIN</TableHead>
                      <TableHead>Từ kho → Đến kho</TableHead>
                      <TableHead>Trạng thái</TableHead>
                      <TableHead className="text-right">Thao tác</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {transfersQuery.data.items.map((tf) => (
                      <TableRow key={tf.id}>
                        <TableCell className="font-mono text-xs">{tf.transferCode}</TableCell>
                        <TableCell className="font-mono text-xs">{tf.vehicleUnit.vin}</TableCell>
                        <TableCell className="text-xs">
                          {tf.fromWarehouse.name} → {tf.toWarehouse.name}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {TRANSFER_STATUS_LABELS[tf.status] ?? tf.status}
                          </Badge>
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
          <Card>
            <CardContent className="p-0">
              {txQuery.isLoading ? (
                <div className="p-6">
                  <Skeleton className="h-24 w-full" />
                </div>
              ) : !txQuery.data?.items.length ? (
                <EmptyState title="Chưa có giao dịch kho nào" />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Mã GD</TableHead>
                      <TableHead>Số VIN</TableHead>
                      <TableHead>Loại giao dịch</TableHead>
                      <TableHead>Kho</TableHead>
                      <TableHead>Ghi chú</TableHead>
                      <TableHead>Thời gian</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {txQuery.data.items.map((t) => (
                      <TableRow key={t.id}>
                        <TableCell className="font-mono text-xs">{t.transactionCode}</TableCell>
                        <TableCell className="font-mono text-xs">{t.vehicleUnit.vin}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{TX_TYPE_LABELS[t.type] ?? t.type}</Badge>
                        </TableCell>
                        <TableCell>{t.warehouse.name}</TableCell>
                        <TableCell className="text-xs">{t.note ?? '—'}</TableCell>
                        <TableCell className="text-xs">{formatDate(t.createdAt, 'vi')}</TableCell>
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
