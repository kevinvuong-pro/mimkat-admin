'use client';

import { toast } from 'sonner';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Car, Plus, Clock, Wallet, FileText, ClipboardList } from 'lucide-react';

import {
  listQuotations,
  createQuotation,
  listSalesOrders,
  approveQuotation,
  cancelSalesOrder,
  listVehicleUnits,
  deliverSalesOrder,
  createSalesContract,
  reserveVehicleForOrder,
  convertQuotationToOrder,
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
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { Tabs, TabsList, TabsContent, TabsTrigger } from '@/components/ui/tabs';
import { listCustomers, listAccessories, listVehicleVersions } from '@/services/erp';

const QUOTE_LABELS: Record<string, string> = {
  DRAFT: 'Nháp',
  EXPIRED: 'Hết hạn',
  REJECTED: 'Từ chối',
  APPROVED: 'Đã duyệt',
  CONVERTED: 'Đã tạo đơn hàng',
  PENDING_APPROVAL: 'Chờ duyệt chiết khấu',
};

const QUOTE_VARIANT: Record<
  string,
  'info' | 'outline' | 'success' | 'warning' | 'secondary' | 'destructive'
> = {
  APPROVED: 'info',
  DRAFT: 'secondary',
  CONVERTED: 'success',
  EXPIRED: 'secondary',
  REJECTED: 'destructive',
  PENDING_APPROVAL: 'warning',
};

const ORDER_LABELS: Record<string, string> = {
  DRAFT: 'Nháp',
  CANCELLED: 'Đã hủy',
  APPROVED: 'Đã duyệt',
  RESERVED: 'Đã giữ xe',
  DELIVERED: 'Đã bàn giao',
  PAID: 'Đã thanh toán đủ',
  CONTRACTED: 'Đã ký hợp đồng',
  PENDING_APPROVAL: 'Chờ duyệt',
  PARTIALLY_PAID: 'Thanh toán 1 phần',
};

const ORDER_VARIANT: Record<
  string,
  'info' | 'outline' | 'success' | 'warning' | 'secondary' | 'destructive'
> = {
  PAID: 'success',
  APPROVED: 'info',
  RESERVED: 'info',
  CONTRACTED: 'info',
  DRAFT: 'secondary',
  DELIVERED: 'success',
  CANCELLED: 'destructive',
  PARTIALLY_PAID: 'warning',
  PENDING_APPROVAL: 'warning',
};

export default function ErpSalesPage() {
  const queryClient = useQueryClient();

  const [notes, setNotes] = useState('');
  const [search, setSearch] = useState('');
  const [versionId, setVersionId] = useState('');
  const [customerId, setCustomerId] = useState('');
  // Create Quotation modal
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [accessoryId, setAccessoryId] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [orderFilter, setOrderFilter] = useState('ALL');
  const [otherFees, setOtherFees] = useState('20000000');
  const [reserveUnitId, setReserveUnitId] = useState('');
  const [discountPercent, setDiscountPercent] = useState('0');
  const [registrationFee, setRegistrationFee] = useState('0');
  // Cancel Order modal
  const [cancelOrderId, setCancelOrderId] = useState<null | string>(null);
  // Reserve Vehicle modal
  const [reserveOrderId, setReserveOrderId] = useState<null | string>(null);

  const customersQuery = useQuery({
    enabled: quoteOpen,
    queryKey: ['erp', 'customers', 'select'],
    queryFn: () => listCustomers({ page: 1, limit: 50 }),
  });
  const quotesQuery = useQuery({
    queryKey: ['erp', 'sales', 'quotations'],
    queryFn: () => listQuotations({ page: 1, limit: 50 }),
  });
  const accessoriesQuery = useQuery({
    enabled: quoteOpen,
    queryKey: ['erp', 'catalog', 'accessories', 'select'],
    queryFn: () => listAccessories({ page: 1, limit: 50 }),
  });
  const ordersQuery = useQuery({
    queryKey: ['erp', 'sales', 'orders'],
    queryFn: () => listSalesOrders({ page: 1, limit: 50 }),
  });
  const versionsQuery = useQuery({
    enabled: quoteOpen,
    queryKey: ['erp', 'catalog', 'versions', 'select'],
    queryFn: () => listVehicleVersions({ page: 1, limit: 50 }),
  });
  const stockUnitsQuery = useQuery({
    enabled: Boolean(reserveOrderId),
    queryKey: ['erp', 'inventory', 'vehicles', 'IN_STOCK'],
    queryFn: () => listVehicleUnits({ page: 1, limit: 50, status: 'IN_STOCK' }),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['erp', 'sales'] });
    queryClient.invalidateQueries({ queryKey: ['erp', 'inventory'] });
  };

  const createQuoteMut = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Lỗi tạo báo giá'),
    mutationFn: () =>
      createQuotation({
        versionId,
        customerId,
        notes: notes || undefined,
        otherFees: Number(otherFees) || 0,
        discountPercent: Number(discountPercent) || 0,
        registrationFee: Number(registrationFee) || 0,
        ...(accessoryId ? { accessories: [{ accessoryId, quantity: 1 }] } : {}),
      }),
    onSuccess: (q) => {
      toast.success(
        q.requiresApproval ? 'Đã tạo báo giá (chờ duyệt chiết khấu)' : 'Đã tạo báo giá thành công',
      );
      setQuoteOpen(false);
      setCustomerId('');
      setVersionId('');
      setAccessoryId('');
      setDiscountPercent('0');
      setNotes('');
      refresh();
    },
  });

  const approveQuoteMut = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Lỗi phê duyệt'),
    mutationFn: (id: string) => approveQuotation(id),
    onSuccess: () => {
      toast.success('Đã phê duyệt báo giá');
      refresh();
    },
  });

  const convertQuoteMut = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Lỗi chuyển đổi'),
    mutationFn: (id: string) => convertQuotationToOrder(id),
    onSuccess: () => {
      toast.success('Đã chuyển báo giá thành đơn hàng');
      refresh();
    },
  });

  const reserveMut = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Lỗi giữ xe'),
    mutationFn: () => reserveVehicleForOrder(reserveOrderId!, reserveUnitId),
    onSuccess: () => {
      toast.success('Đã giữ xe thành công (khóa tồn kho VIN)');
      setReserveOrderId(null);
      setReserveUnitId('');
      refresh();
    },
  });

  const contractMut = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Lỗi tạo hợp đồng'),
    mutationFn: (id: string) => createSalesContract(id),
    onSuccess: () => {
      toast.success('Đã lập hợp đồng bán xe');
      refresh();
    },
  });

  const deliverMut = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Lỗi bàn giao xe'),
    mutationFn: (id: string) => deliverSalesOrder(id),
    onSuccess: () => {
      toast.success('Đã bàn giao xe thành công');
      refresh();
    },
  });

  const cancelMut = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Lỗi hủy đơn'),
    mutationFn: () => cancelSalesOrder(cancelOrderId!, cancelReason),
    onSuccess: () => {
      toast.success('Đã hủy đơn hàng & hoàn kho xe (nếu có)');
      setCancelOrderId(null);
      setCancelReason('');
      refresh();
    },
  });

  const allOrders = ordersQuery.data?.items ?? [];
  const allQuotes = quotesQuery.data?.items ?? [];

  const qSearch = search.trim().toLowerCase();
  const filteredOrders = allOrders.filter((o) => {
    const matchStatus = orderFilter === 'ALL' || o.status === orderFilter;
    const matchText =
      !qSearch ||
      o.orderCode.toLowerCase().includes(qSearch) ||
      o.customer.fullName.toLowerCase().includes(qSearch) ||
      o.customer.phone.toLowerCase().includes(qSearch) ||
      (o.vehicleUnit?.vin.toLowerCase().includes(qSearch) ?? false);
    return matchStatus && matchText;
  });

  const totalOrderValue = allOrders
    .filter((o) => o.status !== 'CANCELLED')
    .reduce((acc, o) => acc + Number(o.totalAmount || 0), 0);
  const totalRemaining = allOrders
    .filter((o) => o.status !== 'CANCELLED')
    .reduce((acc, o) => acc + Number(o.remainingAmount || 0), 0);
  const pendingQuotesCount = allQuotes.filter((q) => q.status === 'PENDING_APPROVAL').length;
  const reservedOrDeliveredCount = allOrders.filter(
    (o) =>
      o.status === 'RESERVED' ||
      o.status === 'CONTRACTED' ||
      o.status === 'DELIVERED' ||
      o.status === 'PAID',
  ).length;

  // Live estimate in quotation modal (matches backend calculation: 10% VAT after discount)
  const selectedVersion = versionsQuery.data?.items.find((v) => v.id === versionId);
  const selectedAcc = accessoriesQuery.data?.items.find((a) => a.id === accessoryId);
  const basePrice = selectedVersion
    ? Number(selectedVersion.promoPrice ?? selectedVersion.listPrice)
    : 0;
  const accPrice = selectedAcc ? Number(selectedAcc.unitPrice) : 0;
  const subTotal = basePrice + accPrice;
  const discAmt = Math.round((subTotal * (Number(discountPercent) || 0)) / 100);
  const taxable = Math.max(0, subTotal - discAmt);
  const vatAmt = Math.round(taxable * 0.1);
  const estimatedTotal =
    taxable + vatAmt + (Number(registrationFee) || 0) + (Number(otherFees) || 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bán hàng & Báo giá"
        icon={<ClipboardList className="size-5" />}
        description="Quy trình Báo giá → Duyệt chiết khấu → Đơn hàng → Giữ xe (VIN) → Hợp đồng → Bàn giao."
        actions={
          <Dialog open={quoteOpen} onOpenChange={setQuoteOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="size-4" />
                Tạo báo giá
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>Tạo báo giá bán xe</DialogTitle>
                <DialogDescription>
                  Chọn khách hàng, phiên bản xe và các khoản phí để hệ thống tạm tính tổng giá lăn
                  bánh.
                </DialogDescription>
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
                <div className="grid gap-1.5">
                  <Label>Phiên bản xe *</Label>
                  <Select value={versionId} onValueChange={setVersionId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Chọn phiên bản xe" />
                    </SelectTrigger>
                    <SelectContent>
                      {versionsQuery.data?.items.map((v) => (
                        <SelectItem key={v.id} value={v.id}>
                          {v.model.brand.name} {v.model.name} {v.name} (
                          {formatVnd(v.promoPrice ?? v.listPrice)})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-1.5">
                  <Label>Phụ kiện kèm theo (tùy chọn)</Label>
                  <Select value={accessoryId} onValueChange={setAccessoryId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Không chọn phụ kiện" />
                    </SelectTrigger>
                    <SelectContent>
                      {accessoriesQuery.data?.items.map((a) => (
                        <SelectItem key={a.id} value={a.id}>
                          {a.name} ({formatVnd(a.unitPrice)})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="grid gap-1.5">
                    <Label>Chiết khấu (%)</Label>
                    <Input
                      type="number"
                      value={discountPercent}
                      onChange={(e) => setDiscountPercent(e.target.value)}
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Trước bạ (VND)</Label>
                    <Input
                      type="number"
                      value={registrationFee}
                      onChange={(e) => setRegistrationFee(e.target.value)}
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Phí khác (VND)</Label>
                    <Input
                      type="number"
                      value={otherFees}
                      onChange={(e) => setOtherFees(e.target.value)}
                    />
                  </div>
                </div>
                {selectedVersion && (
                  <div className="bg-surface flex items-center justify-between rounded-lg border px-3.5 py-2.5">
                    <div>
                      <p className="text-muted-foreground text-xs">
                        Tổng tiền tạm tính (gồm VAT 10%)
                      </p>
                      <p className="text-muted-foreground text-[11px]">
                        Tạm tính {formatVnd(subTotal)}
                        {discAmt > 0 ? ` − CK ${formatVnd(discAmt)}` : ''}
                        {` + VAT ${formatVnd(vatAmt)}`}
                      </p>
                    </div>
                    <p className="text-primary text-base font-bold tabular-nums">
                      {formatVnd(estimatedTotal)}
                    </p>
                  </div>
                )}
                <div className="grid gap-1.5">
                  <Label>Ghi chú</Label>
                  <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setQuoteOpen(false)}>
                  Hủy
                </Button>
                <Button
                  onClick={() => createQuoteMut.mutate()}
                  disabled={!customerId || !versionId || createQuoteMut.isPending}
                >
                  {createQuoteMut.isPending && <ErpSubmitSpinner />}
                  {createQuoteMut.isPending ? 'Đang tính toán...' : 'Lưu báo giá'}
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
          label="Tổng giá trị đơn"
          sub="Không tính đơn đã hủy"
          value={formatVnd(totalOrderValue)}
          icon={<Wallet className="size-4" />}
        />
        <ErpStatCard
          tone="warning"
          label="Còn phải thu"
          value={formatVnd(totalRemaining)}
          icon={<Clock className="size-4" />}
          sub={`Trên ${allOrders.filter((o) => o.remainingAmount > 0 && o.status !== 'CANCELLED').length} đơn hàng`}
        />
        <ErpStatCard
          tone="info"
          label="Đã giữ xe / HĐ / Giao"
          value={reservedOrDeliveredCount}
          icon={<Car className="size-4" />}
          sub={`Tổng ${allOrders.length} đơn hàng`}
        />
        <ErpStatCard
          label="Báo giá chờ duyệt"
          value={pendingQuotesCount}
          icon={<FileText className="size-4" />}
          sub={`Tổng ${allQuotes.length} báo giá`}
          tone={pendingQuotesCount > 0 ? 'danger' : 'success'}
        />
      </div>

      {/* Reserve Vehicle Modal */}
      <Dialog open={Boolean(reserveOrderId)} onOpenChange={(o) => !o && setReserveOrderId(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Giữ xe vật lý (VIN) cho đơn hàng</DialogTitle>
            <DialogDescription>
              Chọn một xe đang ở trạng thái Sẵn sàng bán trong kho.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-1.5 py-2">
            <Label>Chọn xe sẵn sàng bán (IN_STOCK) *</Label>
            <Select value={reserveUnitId} onValueChange={setReserveUnitId}>
              <SelectTrigger>
                <SelectValue placeholder="Chọn số VIN" />
              </SelectTrigger>
              <SelectContent>
                {stockUnitsQuery.data?.items.map((u) => (
                  <SelectItem key={u.id} value={u.id}>
                    {u.vin} — {u.version.model.brand.name} {u.version.model.name} (
                    {u.warehouse.name})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReserveOrderId(null)}>
              Hủy
            </Button>
            <Button
              onClick={() => reserveMut.mutate()}
              disabled={!reserveUnitId || reserveMut.isPending}
            >
              {reserveMut.isPending && <ErpSubmitSpinner />}
              {reserveMut.isPending ? 'Đang giữ xe...' : 'Xác nhận giữ xe'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cancel Order Modal */}
      <Dialog open={Boolean(cancelOrderId)} onOpenChange={(o) => !o && setCancelOrderId(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Hủy đơn hàng bán xe</DialogTitle>
            <DialogDescription>
              Nếu đơn hàng đã giữ xe, hệ thống sẽ tự động hoàn kho VIN.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-1.5 py-2">
            <Label>Lý do hủy *</Label>
            <Textarea
              value={cancelReason}
              placeholder="Nhập lý do hủy đơn..."
              onChange={(e) => setCancelReason(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelOrderId(null)}>
              Đóng
            </Button>
            <Button
              variant="destructive"
              onClick={() => cancelMut.mutate()}
              disabled={!cancelReason.trim() || cancelMut.isPending}
            >
              {cancelMut.isPending && <ErpSubmitSpinner />}
              Xác nhận hủy đơn
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Tabs className="space-y-4" defaultValue="orders">
        <TabsList>
          <TabsTrigger value="orders" className="gap-1.5">
            <ClipboardList className="size-4" />
            Đơn hàng
            <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-[10px] tabular-nums">
              {allOrders.length}
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="quotations" className="gap-1.5">
            <FileText className="size-4" />
            Báo giá
            <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-[10px] tabular-nums">
              {allQuotes.length}
            </Badge>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="orders">
          <Card className="gap-0 overflow-hidden py-0">
            <ErpToolbar countLabel="đơn hàng" count={filteredOrders.length}>
              <SearchInput
                value={search}
                className="w-60"
                onChange={setSearch}
                clearLabel="Xóa tìm kiếm"
                onClear={() => setSearch('')}
                placeholder="Tìm mã đơn, khách hàng, VIN..."
              />
              <ErpFilterPills
                value={orderFilter}
                onChange={setOrderFilter}
                options={[
                  { value: 'ALL', label: 'Tất cả', count: allOrders.length },
                  {
                    label: 'Đã duyệt',
                    value: 'APPROVED',
                    count: allOrders.filter((o) => o.status === 'APPROVED').length,
                  },
                  {
                    value: 'RESERVED',
                    label: 'Đã giữ xe',
                    count: allOrders.filter((o) => o.status === 'RESERVED').length,
                  },
                  {
                    label: 'Đã ký HĐ',
                    value: 'CONTRACTED',
                    count: allOrders.filter((o) => o.status === 'CONTRACTED').length,
                  },
                  {
                    value: 'PAID',
                    label: 'Đã thanh toán',
                    count: allOrders.filter((o) => o.status === 'PAID').length,
                  },
                  {
                    value: 'DELIVERED',
                    label: 'Đã bàn giao',
                    count: allOrders.filter((o) => o.status === 'DELIVERED').length,
                  },
                ]}
              />
            </ErpToolbar>
            <CardContent className="p-0">
              {ordersQuery.isLoading ? (
                <ErpTableSkeleton cols={7} rows={6} />
              ) : ordersQuery.isError ? (
                <div className="p-6">
                  <ErrorState
                    retryLabel="Thử lại"
                    title="Không tải được đơn hàng"
                    onRetry={() => ordersQuery.refetch()}
                  />
                </div>
              ) : !filteredOrders.length ? (
                <EmptyState
                  icon={<ClipboardList className="size-5" />}
                  description="Tạo báo giá mới và chuyển đổi thành đơn hàng bán xe."
                  title={
                    search || orderFilter !== 'ALL'
                      ? 'Không có đơn hàng phù hợp'
                      : 'Chưa có đơn hàng nào'
                  }
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/35 hover:bg-muted/35">
                      <TableHead>Mã đơn / HĐ</TableHead>
                      <TableHead>Khách hàng</TableHead>
                      <TableHead>Xe (VIN)</TableHead>
                      <TableHead className="text-right">Tổng tiền</TableHead>
                      <TableHead className="min-w-[140px] text-right">Còn lại / Tiến độ</TableHead>
                      <TableHead>Trạng thái</TableHead>
                      <TableHead className="text-right">Thao tác</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredOrders.map((o) => {
                      const paid = Math.max(0, Number(o.totalAmount) - Number(o.remainingAmount));
                      return (
                        <TableRow key={o.id}>
                          <TableCell className="font-mono text-xs">
                            <div className="font-semibold">{o.orderCode}</div>
                            {o.contractNumber && (
                              <div className="text-muted-foreground">{o.contractNumber}</div>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="font-medium">{o.customer.fullName}</div>
                            <div className="text-muted-foreground text-xs">{o.customer.phone}</div>
                          </TableCell>
                          <TableCell className="text-xs">
                            {o.vehicleUnit ? (
                              <>
                                <div className="font-medium">
                                  {o.vehicleUnit.version.model.brand.name}{' '}
                                  {o.vehicleUnit.version.model.name}
                                </div>
                                <div className="text-muted-foreground font-mono">
                                  {o.vehicleUnit.vin}
                                </div>
                              </>
                            ) : (
                              <span className="text-muted-foreground">Chưa giữ xe</span>
                            )}
                          </TableCell>
                          <TableCell className="text-right font-semibold tabular-nums">
                            {formatVnd(o.totalAmount)}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="space-y-1">
                              <div className="text-xs font-medium text-amber-700 tabular-nums dark:text-amber-400">
                                {formatVnd(o.remainingAmount)}
                              </div>
                              <ErpProgressBar
                                value={paid}
                                max={Number(o.totalAmount)}
                                tone={o.remainingAmount <= 0 ? 'success' : 'warning'}
                              />
                            </div>
                          </TableCell>
                          <TableCell>
                            <ErpStatusBadge
                              softDanger={o.status === 'CANCELLED'}
                              label={ORDER_LABELS[o.status] ?? o.status}
                              variant={ORDER_VARIANT[o.status] ?? 'outline'}
                            />
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1.5">
                              {o.status !== 'DELIVERED' &&
                                o.status !== 'CANCELLED' &&
                                !o.vehicleUnit && (
                                  <Button size="sm" onClick={() => setReserveOrderId(o.id)}>
                                    Giữ xe
                                  </Button>
                                )}
                              {o.status !== 'DELIVERED' &&
                                o.status !== 'CANCELLED' &&
                                o.vehicleUnit &&
                                !o.contractNumber && (
                                  <Button size="sm" onClick={() => contractMut.mutate(o.id)}>
                                    Lập hợp đồng
                                  </Button>
                                )}
                              {o.status !== 'DELIVERED' &&
                                o.status !== 'CANCELLED' &&
                                o.vehicleUnit &&
                                (o.status === 'PAID' || o.remainingAmount <= 0) && (
                                  <Button size="sm" onClick={() => deliverMut.mutate(o.id)}>
                                    Bàn giao xe
                                  </Button>
                                )}
                              {o.status !== 'DELIVERED' && o.status !== 'CANCELLED' && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setCancelOrderId(o.id)}
                                  className="text-destructive hover:text-destructive"
                                >
                                  Hủy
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

        <TabsContent value="quotations">
          <Card className="gap-0 overflow-hidden py-0">
            <ErpToolbar countLabel="báo giá" count={allQuotes.length}>
              <span className="text-muted-foreground text-xs">
                Báo giá vượt ngưỡng chiết khấu cần được phê duyệt trước khi tạo đơn hàng
              </span>
            </ErpToolbar>
            <CardContent className="p-0">
              {quotesQuery.isLoading ? (
                <ErpTableSkeleton cols={7} rows={5} />
              ) : !allQuotes.length ? (
                <EmptyState
                  title="Chưa có báo giá nào"
                  icon={<FileText className="size-5" />}
                  description="Tạo báo giá bán xe đầu tiên cho khách hàng của bạn."
                  action={
                    <Button size="sm" onClick={() => setQuoteOpen(true)}>
                      <Plus className="size-4" />
                      Tạo báo giá
                    </Button>
                  }
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/35 hover:bg-muted/35">
                      <TableHead>Mã BG</TableHead>
                      <TableHead>Khách hàng</TableHead>
                      <TableHead>Xe báo giá</TableHead>
                      <TableHead className="text-right">Chiết khấu</TableHead>
                      <TableHead className="text-right">Tổng tiền</TableHead>
                      <TableHead>Trạng thái</TableHead>
                      <TableHead className="text-right">Thao tác</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {allQuotes.map((q) => (
                      <TableRow key={q.id}>
                        <TableCell className="text-muted-foreground font-mono text-xs">
                          {q.quotationCode}
                        </TableCell>
                        <TableCell className="font-medium">{q.customer.fullName}</TableCell>
                        <TableCell className="text-xs">
                          {q.version.model.brand.name} {q.version.model.name} {q.version.name}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {q.discountPercent > 0 ? (
                            <Badge variant="warning">{q.discountPercent}%</Badge>
                          ) : (
                            <span className="text-muted-foreground">0%</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">
                          {formatVnd(q.totalAmount)}
                        </TableCell>
                        <TableCell>
                          <ErpStatusBadge
                            softDanger={q.status === 'REJECTED'}
                            label={QUOTE_LABELS[q.status] ?? q.status}
                            variant={QUOTE_VARIANT[q.status] ?? 'outline'}
                          />
                        </TableCell>
                        <TableCell className="text-right">
                          {q.status === 'PENDING_APPROVAL' && (
                            <Button size="sm" onClick={() => approveQuoteMut.mutate(q.id)}>
                              Duyệt báo giá
                            </Button>
                          )}
                          {q.status === 'APPROVED' && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => convertQuoteMut.mutate(q.id)}
                            >
                              Tạo đơn hàng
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
      </Tabs>
    </div>
  );
}
