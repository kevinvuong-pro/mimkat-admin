'use client';

import { toast } from 'sonner';
import { useState } from 'react';
import { Plus, Calendar, Settings } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import {
  createRepairOrder,
  addRepairOrderItem,
  createServiceAppointment,
  transitionRepairOrderStatus,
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
import { apiClient } from '@/lib/api/api-client';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { executeRequest } from '@/lib/api/error-handler';
import type { PaginatedData } from '@/types/api/api-response';
import { listCustomers, listWarehouses } from '@/services/erp';
import { formatVnd, formatDate } from '@/lib/formatting/formatters';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { Tabs, TabsList, TabsContent, TabsTrigger } from '@/components/ui/tabs';

const RO_LABELS: Record<string, string> = {
  CANCELLED: 'Đã hủy',
  RECEIVED: 'Tiếp nhận',
  COMPLETED: 'Hoàn thành',
  DELIVERED: 'Đã giao xe',
  INSPECTING: 'Đang kiểm tra',
  IN_PROGRESS: 'Đang sửa chữa',
  WAITING_APPROVAL: 'Chờ duyệt báo giá',
};

const NEXT_RO_STATUS: Record<string, string | undefined> = {
  COMPLETED: 'DELIVERED',
  RECEIVED: 'INSPECTING',
  IN_PROGRESS: 'COMPLETED',
  INSPECTING: 'WAITING_APPROVAL',
  WAITING_APPROVAL: 'IN_PROGRESS',
};

const APPT_STATUS_LABELS: Record<string, string> = {
  CANCELLED: 'Đã hủy',
  NO_SHOW: 'Không đến',
  SCHEDULED: 'Đã đặt lịch',
  CHECKED_IN: 'Đã tiếp nhận',
};

interface RepairOrderItem {
  id: string;
  status: string;
  orderCode: string;
  laborTotal: number;
  partsTotal: number;
  plateNumber: string;
  totalAmount: number;
  vehicleInfo: string;
  remainingAmount: number;
  customer: { phone: string; fullName: string };
}

interface AppointmentItem {
  id: string;
  status: string;
  plateNumber: string;
  scheduledAt: string;
  serviceType: string;
  vehicleInfo: string;
  appointmentCode: string;
  customer: { phone: string; fullName: string };
}

interface SparePartOption {
  id: string;
  sku: string;
  name: string;
  unitPrice: number;
  totalStock: number;
}

export default function ErpServicePage() {
  const queryClient = useQueryClient();

  const [partId, setPartId] = useState('');
  // Create RO modal
  const [roOpen, setRoOpen] = useState(false);
  const [apptDate, setApptDate] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [apptPlate, setApptPlate] = useState('');
  const [complaint, setComplaint] = useState('');
  const [mileageKm, setMileageKm] = useState('');
  const [unitPrice, setUnitPrice] = useState('');
  // Create Appointment modal
  const [apptOpen, setApptOpen] = useState(false);
  const [customerId, setCustomerId] = useState('');
  const [apptVehicle, setApptVehicle] = useState('');
  const [description, setDescription] = useState('');
  const [plateNumber, setPlateNumber] = useState('');
  const [vehicleInfo, setVehicleInfo] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [apptCustomerId, setApptCustomerId] = useState('');
  const [apptType, setApptType] = useState('Bảo dưỡng định kỳ');
  // Add item modal
  const [itemRo, setItemRo] = useState<null | RepairOrderItem>(null);
  const [itemType, setItemType] = useState<'PART' | 'LABOR'>('LABOR');

  const customersQuery = useQuery({
    enabled: apptOpen || roOpen,
    queryKey: ['erp', 'customers', 'select'],
    queryFn: () => listCustomers({ page: 1, limit: 50 }),
  });
  const partsQuery = useQuery({
    queryKey: ['erp', 'parts', 'select'],
    enabled: Boolean(itemRo) && itemType === 'PART',
    queryFn: () =>
      executeRequest<PaginatedData<SparePartOption>>(() =>
        apiClient.get('/erp/parts', { params: { page: 1, limit: 50 } }),
      ),
  });
  const warehousesQuery = useQuery({
    queryKey: ['erp', 'warehouses', 'parts'],
    enabled: Boolean(itemRo) && itemType === 'PART',
    queryFn: () => listWarehouses({ page: 1, limit: 50, type: 'SPARE_PARTS' }),
  });
  const apptQuery = useQuery({
    queryKey: ['erp', 'service', 'appointments'],
    queryFn: () =>
      executeRequest<PaginatedData<AppointmentItem>>(() =>
        apiClient.get('/erp/service/appointments', { params: { page: 1, limit: 50 } }),
      ),
  });
  const roQuery = useQuery({
    queryKey: ['erp', 'service', 'repair-orders'],
    queryFn: () =>
      executeRequest<PaginatedData<RepairOrderItem>>(() =>
        apiClient.get('/erp/service/repair-orders', { params: { page: 1, limit: 50 } }),
      ),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['erp', 'service'] });
    queryClient.invalidateQueries({ queryKey: ['erp', 'parts'] });
  };

  const createApptMut = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Lỗi đặt lịch hẹn'),
    mutationFn: () =>
      createServiceAppointment({
        serviceType: apptType,
        plateNumber: apptPlate,
        vehicleInfo: apptVehicle,
        customerId: apptCustomerId,
        scheduledAt: new Date(apptDate).toISOString(),
      }),
    onSuccess: () => {
      toast.success('Đã đặt lịch hẹn dịch vụ');
      setApptOpen(false);
      setApptCustomerId('');
      setApptPlate('');
      setApptVehicle('');
      setApptDate('');
      refresh();
    },
  });

  const createRoMut = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Lỗi tạo RO'),
    mutationFn: () =>
      createRepairOrder({
        customerId,
        plateNumber,
        vehicleInfo,
        complaint: complaint || undefined,
        mileageKm: mileageKm ? Number(mileageKm) : undefined,
      }),
    onSuccess: () => {
      toast.success('Đã tạo lệnh sửa chữa (RO) mới');
      setRoOpen(false);
      setCustomerId('');
      setPlateNumber('');
      setVehicleInfo('');
      setMileageKm('');
      setComplaint('');
      refresh();
    },
  });

  const addItemMut = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Lỗi thêm hạng mục'),
    mutationFn: () =>
      addRepairOrderItem(itemRo!.id, {
        description,
        type: itemType,
        quantity: Number(quantity),
        unitPrice: Number(unitPrice),
        partId: itemType === 'PART' ? partId : undefined,
        warehouseId: itemType === 'PART' ? warehouseId : undefined,
      }),
    onSuccess: () => {
      toast.success(
        itemType === 'PART' ? 'Đã thêm phụ tùng & trừ kho thành công' : 'Đã thêm hạng mục công',
      );
      setItemRo(null);
      setDescription('');
      setPartId('');
      setQuantity('1');
      setUnitPrice('');
      refresh();
    },
  });

  const statusMut = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Lỗi chuyển trạng thái'),
    mutationFn: (p: { id: string; status: string }) => transitionRepairOrderStatus(p.id, p.status),
    onSuccess: () => {
      toast.success('Đã cập nhật trạng thái lệnh sửa chữa');
      refresh();
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dịch vụ hậu mãi"
        icon={<Settings className="size-5" />}
        description="Quản lý lịch hẹn bảo dưỡng và lệnh sửa chữa (RO) liên kết trừ kho phụ tùng."
        actions={
          <div className="flex flex-wrap gap-2">
            <Dialog open={apptOpen} onOpenChange={setApptOpen}>
              <DialogTrigger asChild>
                <Button size="sm" variant="outline">
                  <Calendar className="size-4" />
                  Đặt lịch hẹn
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Đặt lịch hẹn bảo dưỡng / sửa chữa</DialogTitle>
                </DialogHeader>
                <div className="grid gap-3 py-2">
                  <div className="grid gap-1.5">
                    <Label>Khách hàng *</Label>
                    <Select value={apptCustomerId} onValueChange={setApptCustomerId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Chọn khách hàng" />
                      </SelectTrigger>
                      <SelectContent>
                        {customersQuery.data?.items.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.customerCode} — {c.fullName}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="grid gap-1.5">
                      <Label>Biển số xe *</Label>
                      <Input value={apptPlate} onChange={(e) => setApptPlate(e.target.value)} />
                    </div>
                    <div className="grid gap-1.5">
                      <Label>Thời gian *</Label>
                      <Input
                        value={apptDate}
                        type="datetime-local"
                        onChange={(e) => setApptDate(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Thông tin xe *</Label>
                    <Input value={apptVehicle} onChange={(e) => setApptVehicle(e.target.value)} />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Loại dịch vụ *</Label>
                    <Input value={apptType} onChange={(e) => setApptType(e.target.value)} />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setApptOpen(false)}>
                    Hủy
                  </Button>
                  <Button
                    onClick={() => createApptMut.mutate()}
                    disabled={
                      !apptCustomerId ||
                      !apptPlate.trim() ||
                      !apptVehicle.trim() ||
                      !apptDate ||
                      createApptMut.isPending
                    }
                  >
                    Xác nhận đặt lịch
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
            <Dialog open={roOpen} onOpenChange={setRoOpen}>
              <DialogTrigger asChild>
                <Button size="sm">
                  <Plus className="size-4" />
                  Tạo lệnh sửa chữa (RO)
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Tiếp nhận xe & Tạo lệnh sửa chữa</DialogTitle>
                </DialogHeader>
                <div className="grid gap-3 py-2">
                  <div className="grid gap-1.5">
                    <Label>Khách hàng *</Label>
                    <Select value={customerId} onValueChange={setCustomerId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Chọn khách hàng" />
                      </SelectTrigger>
                      <SelectContent>
                        {customersQuery.data?.items.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.customerCode} — {c.fullName}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="grid gap-1.5">
                      <Label>Biển số xe *</Label>
                      <Input
                        value={plateNumber}
                        placeholder="VD: 51K-999.99"
                        onChange={(e) => setPlateNumber(e.target.value)}
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label>Số km hiện tại</Label>
                      <Input
                        type="number"
                        value={mileageKm}
                        onChange={(e) => setMileageKm(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Thông tin xe *</Label>
                    <Input
                      value={vehicleInfo}
                      placeholder="VD: Toyota Vios 1.5G 2025"
                      onChange={(e) => setVehicleInfo(e.target.value)}
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Yêu cầu / Hiện trạng</Label>
                    <Textarea value={complaint} onChange={(e) => setComplaint(e.target.value)} />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setRoOpen(false)}>
                    Hủy
                  </Button>
                  <Button
                    onClick={() => createRoMut.mutate()}
                    disabled={
                      !customerId ||
                      !plateNumber.trim() ||
                      !vehicleInfo.trim() ||
                      createRoMut.isPending
                    }
                  >
                    {createRoMut.isPending ? 'Đang tạo...' : 'Tạo RO'}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        }
      />

      {/* Add Labor / Part Item Modal */}
      <Dialog open={Boolean(itemRo)} onOpenChange={(o) => !o && setItemRo(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Thêm hạng mục vào {itemRo?.orderCode}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div className="grid gap-1.5">
              <Label>Loại hạng mục</Label>
              <Select value={itemType} onValueChange={(v) => setItemType(v as 'PART' | 'LABOR')}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="LABOR">Tiền công dịch vụ</SelectItem>
                  <SelectItem value="PART">Phụ tùng (tự động trừ kho)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {itemType === 'PART' && (
              <>
                <div className="grid gap-1.5">
                  <Label>Chọn phụ tùng *</Label>
                  <Select
                    value={partId}
                    onValueChange={(id) => {
                      setPartId(id);
                      const found = partsQuery.data?.items.find((p) => p.id === id);
                      if (found) {
                        setDescription(found.name);
                        setUnitPrice(String(found.unitPrice));
                      }
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Chọn phụ tùng" />
                    </SelectTrigger>
                    <SelectContent>
                      {partsQuery.data?.items.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.sku} — {p.name} (Tồn: {p.totalStock})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-1.5">
                  <Label>Kho xuất phụ tùng *</Label>
                  <Select value={warehouseId} onValueChange={setWarehouseId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Chọn kho phụ tùng" />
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
              </>
            )}
            <div className="grid gap-1.5">
              <Label>Mô tả *</Label>
              <Input value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>Số lượng *</Label>
                <Input
                  type="number"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </div>
              <div className="grid gap-1.5">
                <Label>Đơn giá (VND) *</Label>
                <Input
                  type="number"
                  value={unitPrice}
                  onChange={(e) => setUnitPrice(e.target.value)}
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setItemRo(null)}>
              Hủy
            </Button>
            <Button
              onClick={() => addItemMut.mutate()}
              disabled={
                !description.trim() ||
                !unitPrice ||
                (itemType === 'PART' && (!partId || !warehouseId)) ||
                addItemMut.isPending
              }
            >
              {addItemMut.isPending ? 'Đang lưu...' : 'Thêm hạng mục'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Tabs className="space-y-4" defaultValue="orders">
        <TabsList>
          <TabsTrigger value="orders" className="gap-1.5">
            <Settings className="size-4" />
            Lệnh sửa chữa (RO)
          </TabsTrigger>
          <TabsTrigger className="gap-1.5" value="appointments">
            <Calendar className="size-4" />
            Lịch hẹn dịch vụ
          </TabsTrigger>
        </TabsList>

        <TabsContent value="orders">
          <Card>
            <CardContent className="p-0">
              {roQuery.isLoading ? (
                <div className="p-6">
                  <Skeleton className="h-24 w-full" />
                </div>
              ) : roQuery.isError ? (
                <div className="p-6">
                  <ErrorState
                    retryLabel="Thử lại"
                    onRetry={() => roQuery.refetch()}
                    title="Không tải được lệnh sửa chữa"
                  />
                </div>
              ) : !roQuery.data?.items.length ? (
                <EmptyState title="Chưa có lệnh sửa chữa nào" />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Mã RO</TableHead>
                      <TableHead>Biển số / Xe</TableHead>
                      <TableHead>Khách hàng</TableHead>
                      <TableHead className="text-right">Tiền công</TableHead>
                      <TableHead className="text-right">Phụ tùng</TableHead>
                      <TableHead className="text-right">Tổng cộng</TableHead>
                      <TableHead>Trạng thái</TableHead>
                      <TableHead className="text-right">Thao tác</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {roQuery.data.items.map((ro) => {
                      const next = NEXT_RO_STATUS[ro.status];
                      return (
                        <TableRow key={ro.id}>
                          <TableCell className="font-mono text-xs font-medium">
                            {ro.orderCode}
                          </TableCell>
                          <TableCell>
                            <div className="font-mono text-xs font-semibold">{ro.plateNumber}</div>
                            <div className="text-muted-foreground text-xs">{ro.vehicleInfo}</div>
                          </TableCell>
                          <TableCell>
                            <div className="text-sm font-medium">{ro.customer.fullName}</div>
                            <div className="text-muted-foreground text-xs">{ro.customer.phone}</div>
                          </TableCell>
                          <TableCell className="text-right">{formatVnd(ro.laborTotal)}</TableCell>
                          <TableCell className="text-right">{formatVnd(ro.partsTotal)}</TableCell>
                          <TableCell className="text-right font-semibold">
                            {formatVnd(ro.totalAmount)}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">{RO_LABELS[ro.status] ?? ro.status}</Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1.5">
                              {ro.status !== 'DELIVERED' && ro.status !== 'CANCELLED' && (
                                <Button size="sm" variant="outline" onClick={() => setItemRo(ro)}>
                                  + Công/PT
                                </Button>
                              )}
                              {next && (
                                <Button
                                  size="sm"
                                  disabled={statusMut.isPending}
                                  onClick={() => statusMut.mutate({ id: ro.id, status: next })}
                                >
                                  → {RO_LABELS[next]}
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="appointments">
          <Card>
            <CardContent className="p-0">
              {apptQuery.isLoading ? (
                <div className="p-6">
                  <Skeleton className="h-24 w-full" />
                </div>
              ) : !apptQuery.data?.items.length ? (
                <EmptyState title="Chưa có lịch hẹn dịch vụ nào" />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Mã lịch</TableHead>
                      <TableHead>Khách hàng</TableHead>
                      <TableHead>Biển số / Xe</TableHead>
                      <TableHead>Loại dịch vụ</TableHead>
                      <TableHead>Thời gian</TableHead>
                      <TableHead>Trạng thái</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {apptQuery.data.items.map((a) => (
                      <TableRow key={a.id}>
                        <TableCell className="font-mono text-xs">{a.appointmentCode}</TableCell>
                        <TableCell>{a.customer.fullName}</TableCell>
                        <TableCell className="text-xs">
                          {a.plateNumber} · {a.vehicleInfo}
                        </TableCell>
                        <TableCell>{a.serviceType}</TableCell>
                        <TableCell className="text-xs">{formatDate(a.scheduledAt, 'vi')}</TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {APPT_STATUS_LABELS[a.status] ?? a.status}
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
      </Tabs>
    </div>
  );
}
