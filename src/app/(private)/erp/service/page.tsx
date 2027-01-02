'use client';

import { toast } from 'sonner';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Wrench, Calendar, Settings, ArrowRight, CheckCircle2 } from 'lucide-react';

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
import { apiClient } from '@/lib/api/api-client';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { executeRequest } from '@/lib/api/error-handler';
import { SearchInput } from '@/components/ui/search-input';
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

const RO_VARIANT: Record<
  string,
  'info' | 'outline' | 'success' | 'warning' | 'secondary' | 'destructive'
> = {
  INSPECTING: 'info',
  IN_PROGRESS: 'info',
  COMPLETED: 'success',
  DELIVERED: 'success',
  RECEIVED: 'secondary',
  CANCELLED: 'destructive',
  WAITING_APPROVAL: 'warning',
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

const APPT_VARIANT: Record<string, 'info' | 'success' | 'secondary' | 'destructive'> = {
  SCHEDULED: 'info',
  NO_SHOW: 'secondary',
  CHECKED_IN: 'success',
  CANCELLED: 'destructive',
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
  const [search, setSearch] = useState('');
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
  const [roFilter, setRoFilter] = useState('ALL');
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

  const allRos = roQuery.data?.items ?? [];
  const allAppts = apptQuery.data?.items ?? [];
  const qSearch = search.trim().toLowerCase();
  const filteredRos = allRos.filter((ro) => {
    const matchStatus = roFilter === 'ALL' || ro.status === roFilter;
    const matchText =
      !qSearch ||
      ro.orderCode.toLowerCase().includes(qSearch) ||
      ro.plateNumber.toLowerCase().includes(qSearch) ||
      ro.customer.fullName.toLowerCase().includes(qSearch) ||
      ro.vehicleInfo.toLowerCase().includes(qSearch);
    return matchStatus && matchText;
  });

  const inProgressCount = allRos.filter(
    (r) =>
      r.status === 'INSPECTING' || r.status === 'IN_PROGRESS' || r.status === 'WAITING_APPROVAL',
  ).length;
  const completedCount = allRos.filter(
    (r) => r.status === 'COMPLETED' || r.status === 'DELIVERED',
  ).length;
  const estItemSubtotal = (Number(quantity) || 0) * (Number(unitPrice) || 0);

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
              <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                  <DialogTitle>Đặt lịch hẹn bảo dưỡng / sửa chữa</DialogTitle>
                  <DialogDescription>
                    Ghi nhận lịch hẹn trước để xưởng chuẩn bị khoang và phụ tùng.
                  </DialogDescription>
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
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="grid gap-1.5">
                      <Label>Biển số xe *</Label>
                      <Input
                        value={apptPlate}
                        className="font-mono"
                        placeholder="VD: 51K-123.45"
                        onChange={(e) => setApptPlate(e.target.value)}
                      />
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
                    <Input
                      value={apptVehicle}
                      placeholder="VD: Toyota Camry 2.5Q"
                      onChange={(e) => setApptVehicle(e.target.value)}
                    />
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
                    {createApptMut.isPending && <ErpSubmitSpinner />}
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
              <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                  <DialogTitle>Tiếp nhận xe & Tạo lệnh sửa chữa</DialogTitle>
                  <DialogDescription>Mở lệnh RO mới cho xe vào xưởng dịch vụ.</DialogDescription>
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
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="grid gap-1.5">
                      <Label>Biển số xe *</Label>
                      <Input
                        value={plateNumber}
                        className="font-mono"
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
                    {createRoMut.isPending && <ErpSubmitSpinner />}
                    {createRoMut.isPending ? 'Đang tạo...' : 'Tạo RO'}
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
          label="Tổng lệnh RO"
          icon={<Settings className="size-4" />}
          value={roQuery.data?.meta?.total ?? allRos.length}
        />
        <ErpStatCard
          tone="warning"
          label="Đang xử lý"
          value={inProgressCount}
          icon={<Wrench className="size-4" />}
          sub="Kiểm tra / Chờ duyệt / Đang sửa"
        />
        <ErpStatCard
          tone="success"
          value={completedCount}
          label="Hoàn thành / Đã giao"
          icon={<CheckCircle2 className="size-4" />}
        />
        <ErpStatCard
          tone="info"
          value={allAppts.length}
          label="Lịch hẹn dịch vụ"
          icon={<Calendar className="size-4" />}
          sub={`Đã đặt: ${allAppts.filter((a) => a.status === 'SCHEDULED').length}`}
        />
      </div>

      {/* Add Labor / Part Item Modal */}
      <Dialog open={Boolean(itemRo)} onOpenChange={(o) => !o && setItemRo(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Thêm hạng mục vào {itemRo?.orderCode}</DialogTitle>
            <DialogDescription>
              Phụ tùng thêm vào lệnh RO sẽ tự động trừ tồn kho tương ứng.
            </DialogDescription>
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
                <Label>Đơn giá (VND) *</Label>
                <Input
                  type="number"
                  value={unitPrice}
                  onChange={(e) => setUnitPrice(e.target.value)}
                />
              </div>
            </div>
            {estItemSubtotal > 0 && (
              <div className="bg-surface flex items-center justify-between rounded-lg border px-3.5 py-2.5">
                <span className="text-muted-foreground text-xs">Thành tiền hạng mục</span>
                <span className="text-primary text-sm font-bold tabular-nums">
                  {formatVnd(estItemSubtotal)}
                </span>
              </div>
            )}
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
              {addItemMut.isPending && <ErpSubmitSpinner />}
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
            <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-[10px] tabular-nums">
              {allRos.length}
            </Badge>
          </TabsTrigger>
          <TabsTrigger className="gap-1.5" value="appointments">
            <Calendar className="size-4" />
            Lịch hẹn dịch vụ
            <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-[10px] tabular-nums">
              {allAppts.length}
            </Badge>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="orders">
          <Card className="gap-0 overflow-hidden py-0">
            <ErpToolbar countLabel="lệnh RO" count={filteredRos.length}>
              <SearchInput
                value={search}
                className="w-60"
                onChange={setSearch}
                clearLabel="Xóa tìm kiếm"
                onClear={() => setSearch('')}
                placeholder="Tìm mã RO, biển số, KH..."
              />
              <ErpFilterPills
                value={roFilter}
                onChange={setRoFilter}
                options={[
                  { value: 'ALL', label: 'Tất cả', count: allRos.length },
                  {
                    value: 'RECEIVED',
                    label: 'Tiếp nhận',
                    count: allRos.filter((r) => r.status === 'RECEIVED').length,
                  },
                  {
                    label: 'Kiểm tra',
                    value: 'INSPECTING',
                    count: allRos.filter((r) => r.status === 'INSPECTING').length,
                  },
                  {
                    label: 'Đang sửa',
                    value: 'IN_PROGRESS',
                    count: allRos.filter((r) => r.status === 'IN_PROGRESS').length,
                  },
                  {
                    value: 'COMPLETED',
                    label: 'Hoàn thành',
                    count: allRos.filter((r) => r.status === 'COMPLETED').length,
                  },
                ]}
              />
            </ErpToolbar>
            <CardContent className="p-0">
              {roQuery.isLoading ? (
                <ErpTableSkeleton cols={8} rows={6} />
              ) : roQuery.isError ? (
                <div className="p-6">
                  <ErrorState
                    retryLabel="Thử lại"
                    onRetry={() => roQuery.refetch()}
                    title="Không tải được lệnh sửa chữa"
                  />
                </div>
              ) : !filteredRos.length ? (
                <EmptyState
                  icon={<Settings className="size-5" />}
                  description="Tạo lệnh sửa chữa mới khi tiếp nhận xe vào xưởng dịch vụ."
                  title={
                    search || roFilter !== 'ALL'
                      ? 'Không tìm thấy lệnh RO phù hợp'
                      : 'Chưa có lệnh sửa chữa nào'
                  }
                  action={
                    <Button size="sm" onClick={() => setRoOpen(true)}>
                      <Plus className="size-4" />
                      Tạo RO mới
                    </Button>
                  }
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/35 hover:bg-muted/35">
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
                    {filteredRos.map((ro) => {
                      const next = NEXT_RO_STATUS[ro.status];
                      return (
                        <TableRow key={ro.id}>
                          <TableCell className="text-muted-foreground font-mono text-xs font-semibold">
                            {ro.orderCode}
                          </TableCell>
                          <TableCell>
                            <div className="bg-muted/70 border-border inline-flex rounded border px-1.5 py-0.5 font-mono text-xs font-semibold">
                              {ro.plateNumber}
                            </div>
                            <div className="text-muted-foreground mt-0.5 text-xs">
                              {ro.vehicleInfo}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="text-sm font-medium">{ro.customer.fullName}</div>
                            <div className="text-muted-foreground text-xs">{ro.customer.phone}</div>
                          </TableCell>
                          <TableCell className="text-right text-sm tabular-nums">
                            {formatVnd(ro.laborTotal)}
                          </TableCell>
                          <TableCell className="text-right text-sm tabular-nums">
                            {formatVnd(ro.partsTotal)}
                          </TableCell>
                          <TableCell className="text-right font-semibold tabular-nums">
                            {formatVnd(ro.totalAmount)}
                          </TableCell>
                          <TableCell>
                            <ErpStatusBadge
                              softDanger={ro.status === 'CANCELLED'}
                              label={RO_LABELS[ro.status] ?? ro.status}
                              variant={RO_VARIANT[ro.status] ?? 'outline'}
                            />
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
                                  <ArrowRight className="size-3.5" />
                                  {RO_LABELS[next]}
                                </Button>
                              )}
                              {(ro.status === 'RECEIVED' ||
                                ro.status === 'INSPECTING' ||
                                ro.status === 'WAITING_APPROVAL' ||
                                ro.status === 'IN_PROGRESS') && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  disabled={statusMut.isPending}
                                  className="text-destructive hover:text-destructive"
                                  onClick={() =>
                                    statusMut.mutate({ id: ro.id, status: 'CANCELLED' })
                                  }
                                >
                                  Hủy RO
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
          <Card className="gap-0 overflow-hidden py-0">
            <ErpToolbar countLabel="lịch hẹn" count={allAppts.length}>
              <span className="text-muted-foreground text-xs">
                Danh sách khách hàng đặt lịch bảo dưỡng & sửa chữa trước
              </span>
            </ErpToolbar>
            <CardContent className="p-0">
              {apptQuery.isLoading ? (
                <ErpTableSkeleton cols={6} rows={5} />
              ) : !allAppts.length ? (
                <EmptyState
                  title="Chưa có lịch hẹn dịch vụ nào"
                  icon={<Calendar className="size-5" />}
                  description="Đặt lịch hẹn bảo dưỡng cho khách hàng ngay từ nút Đặt lịch hẹn."
                  action={
                    <Button size="sm" onClick={() => setApptOpen(true)}>
                      <Calendar className="size-4" />
                      Đặt lịch hẹn
                    </Button>
                  }
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/35 hover:bg-muted/35">
                      <TableHead>Mã lịch</TableHead>
                      <TableHead>Khách hàng</TableHead>
                      <TableHead>Biển số / Xe</TableHead>
                      <TableHead>Loại dịch vụ</TableHead>
                      <TableHead>Thời gian</TableHead>
                      <TableHead>Trạng thái</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {allAppts.map((a) => (
                      <TableRow key={a.id}>
                        <TableCell className="text-muted-foreground font-mono text-xs">
                          {a.appointmentCode}
                        </TableCell>
                        <TableCell className="font-medium">{a.customer.fullName}</TableCell>
                        <TableCell>
                          <div className="bg-muted/70 border-border inline-flex rounded border px-1.5 py-0.5 font-mono text-xs font-semibold">
                            {a.plateNumber}
                          </div>
                          <div className="text-muted-foreground mt-0.5 text-xs">
                            {a.vehicleInfo}
                          </div>
                        </TableCell>
                        <TableCell className="text-sm">{a.serviceType}</TableCell>
                        <TableCell className="text-muted-foreground text-xs tabular-nums">
                          {formatDate(a.scheduledAt, 'vi')}
                        </TableCell>
                        <TableCell>
                          <ErpStatusBadge
                            softDanger={a.status === 'CANCELLED'}
                            variant={APPT_VARIANT[a.status] ?? 'outline'}
                            label={APPT_STATUS_LABELS[a.status] ?? a.status}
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
      </Tabs>
    </div>
  );
}
