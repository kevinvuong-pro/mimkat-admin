'use client';

import { toast } from 'sonner';
import { useState } from 'react';
import { Plus, FileText, ClipboardList } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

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
import { formatVnd } from '@/lib/formatting/formatters';
import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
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

export default function ErpSalesPage() {
  const queryClient = useQueryClient();

  const [notes, setNotes] = useState('');
  const [versionId, setVersionId] = useState('');
  const [customerId, setCustomerId] = useState('');
  // Create Quotation modal
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [accessoryId, setAccessoryId] = useState('');
  const [cancelReason, setCancelReason] = useState('');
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
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Tạo báo giá bán xe</DialogTitle>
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
                <div className="grid grid-cols-3 gap-3">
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
                  {createQuoteMut.isPending ? 'Đang tính toán...' : 'Lưu báo giá'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        }
      />

      {/* Reserve Vehicle Modal */}
      <Dialog open={Boolean(reserveOrderId)} onOpenChange={(o) => !o && setReserveOrderId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Giữ xe vật lý (VIN) cho đơn hàng</DialogTitle>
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
              {reserveMut.isPending ? 'Đang giữ xe...' : 'Xác nhận giữ xe'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cancel Order Modal */}
      <Dialog open={Boolean(cancelOrderId)} onOpenChange={(o) => !o && setCancelOrderId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hủy đơn hàng bán xe</DialogTitle>
          </DialogHeader>
          <div className="grid gap-1.5 py-2">
            <Label>Lý do hủy (sẽ tự hoàn kho xe nếu đã giữ) *</Label>
            <Textarea value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} />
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
          </TabsTrigger>
          <TabsTrigger value="quotations" className="gap-1.5">
            <FileText className="size-4" />
            Báo giá
          </TabsTrigger>
        </TabsList>

        <TabsContent value="orders">
          <Card>
            <CardContent className="p-0">
              {ordersQuery.isLoading ? (
                <div className="p-6">
                  <Skeleton className="h-24 w-full" />
                </div>
              ) : ordersQuery.isError ? (
                <div className="p-6">
                  <ErrorState
                    retryLabel="Thử lại"
                    title="Không tải được đơn hàng"
                    onRetry={() => ordersQuery.refetch()}
                  />
                </div>
              ) : !ordersQuery.data?.items.length ? (
                <EmptyState title="Chưa có đơn hàng nào" />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Mã đơn / HĐ</TableHead>
                      <TableHead>Khách hàng</TableHead>
                      <TableHead>Xe (VIN)</TableHead>
                      <TableHead className="text-right">Tổng tiền</TableHead>
                      <TableHead className="text-right">Còn lại</TableHead>
                      <TableHead>Trạng thái</TableHead>
                      <TableHead className="text-right">Thao tác</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {ordersQuery.data.items.map((o) => (
                      <TableRow key={o.id}>
                        <TableCell className="font-mono text-xs">
                          <div className="font-medium">{o.orderCode}</div>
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
                              <div>
                                {o.vehicleUnit.version.model.brand.name}{' '}
                                {o.vehicleUnit.version.model.name}
                              </div>
                              <div className="text-muted-foreground font-mono">
                                {o.vehicleUnit.vin}
                              </div>
                            </>
                          ) : (
                            'Chưa giữ xe'
                          )}
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {formatVnd(o.totalAmount)}
                        </TableCell>
                        <TableCell className="text-right text-amber-600 dark:text-amber-400">
                          {formatVnd(o.remainingAmount)}
                        </TableCell>
                        <TableCell>
                          <Badge variant={o.status === 'DELIVERED' ? 'default' : 'outline'}>
                            {ORDER_LABELS[o.status] ?? o.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1.5">
                            {o.status === 'APPROVED' && (
                              <Button size="sm" onClick={() => setReserveOrderId(o.id)}>
                                Giữ xe
                              </Button>
                            )}
                            {o.status === 'RESERVED' && (
                              <Button size="sm" onClick={() => contractMut.mutate(o.id)}>
                                Lập hợp đồng
                              </Button>
                            )}
                            {o.status === 'PAID' && (
                              <Button size="sm" onClick={() => deliverMut.mutate(o.id)}>
                                Bàn giao xe
                              </Button>
                            )}
                            {o.status !== 'DELIVERED' && o.status !== 'CANCELLED' && (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="text-destructive"
                                onClick={() => setCancelOrderId(o.id)}
                              >
                                Hủy
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="quotations">
          <Card>
            <CardContent className="p-0">
              {quotesQuery.isLoading ? (
                <div className="p-6">
                  <Skeleton className="h-24 w-full" />
                </div>
              ) : !quotesQuery.data?.items.length ? (
                <EmptyState title="Chưa có báo giá nào" />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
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
                    {quotesQuery.data.items.map((q) => (
                      <TableRow key={q.id}>
                        <TableCell className="font-mono text-xs">{q.quotationCode}</TableCell>
                        <TableCell>{q.customer.fullName}</TableCell>
                        <TableCell className="text-xs">
                          {q.version.model.brand.name} {q.version.model.name} {q.version.name}
                        </TableCell>
                        <TableCell className="text-right">{q.discountPercent}%</TableCell>
                        <TableCell className="text-right font-medium">
                          {formatVnd(q.totalAmount)}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={q.status === 'PENDING_APPROVAL' ? 'destructive' : 'outline'}
                          >
                            {QUOTE_LABELS[q.status] ?? q.status}
                          </Badge>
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
