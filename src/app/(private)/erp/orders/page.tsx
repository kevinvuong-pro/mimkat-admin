'use client';

import { z } from 'zod';
import { toast } from 'sonner';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Clock, Truck, ShoppingCart, CircleDollarSign } from 'lucide-react';

import {
  Form,
  FormItem,
  FormField,
  FormLabel,
  FormControl,
  FormMessage,
} from '@/components/ui/form';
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
import { Button } from '@/components/ui/button';
import {
  createErpId,
  type ErpOrder,
  getOrderTotal,
  INITIAL_ORDERS,
  type OrderType,
  type OrderStatus,
  formatCurrencyVnd,
} from '@/app/(private)/erp/_lib/erp-mock-data';
import { useI18n } from '@/providers/i18n-provider';
import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { SearchInput } from '@/components/ui/search-input';
import { EmptyState } from '@/components/ui/state-display';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ErpStatCard } from '@/app/(private)/erp/_components/erp-stat-card';

const ORDER_STATUS_CLASSES: Record<OrderStatus, string> = {
  cancelled: 'border-destructive/25 bg-destructive/10 text-destructive',
  processing: 'border-blue-500/25 bg-blue-500/10 text-blue-700 dark:text-blue-400',
  pending: 'border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-400',
  completed: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
};

function createOrderSchema(messages: {
  emailInvalid: string;
  nameMinLength: string;
  partnerRequired: string;
  itemNameRequired: string;
  priceNonNegative: string;
  quantityPositive: string;
}) {
  return z.object({
    warehouse: z.string().min(1),
    type: z.enum(['sales', 'purchase']),
    partner: z
      .string()
      .trim()
      .min(1, messages.partnerRequired)
      .min(2, messages.nameMinLength)
      .max(120),
    itemName: z
      .string()
      .trim()
      .min(1, messages.itemNameRequired)
      .min(2, messages.nameMinLength)
      .max(150),
    contactEmail: z
      .string()
      .trim()
      .refine(
        (value) => value === '' || z.string().email().safeParse(value).success,
        messages.emailInvalid,
      ),
    quantity: z
      .string()
      .trim()
      .refine(
        (value) => value !== '' && Number.isInteger(Number(value)) && Number(value) >= 1,
        messages.quantityPositive,
      ),
    unitPrice: z
      .string()
      .trim()
      .refine(
        (value) => value !== '' && Number.isFinite(Number(value)) && Number(value) >= 0,
        messages.priceNonNegative,
      ),
  });
}

type OrderFormValues = z.infer<ReturnType<typeof createOrderSchema>>;

const DEFAULT_FORM_VALUES: OrderFormValues = {
  partner: '',
  itemName: '',
  type: 'sales',
  quantity: '10',
  contactEmail: '',
  unitPrice: '1500000',
  warehouse: 'WH-HCM-01',
};

export default function OrdersPage() {
  const { t, locale } = useI18n();

  const [search, setSearch] = useState('');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [orders, setOrders] = useState<ErpOrder[]>(INITIAL_ORDERS);
  const [statusTab, setStatusTab] = useState<'all' | OrderStatus>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | OrderType>('all');
  const [selectedOrderId, setSelectedOrderId] = useState<null | string>(null);

  const orderForm = useForm<OrderFormValues>({
    defaultValues: DEFAULT_FORM_VALUES,
    resolver: zodResolver(
      createOrderSchema({
        emailInvalid: t.erp.validation.emailInvalid,
        nameMinLength: t.erp.validation.nameMinLength,
        partnerRequired: t.erp.validation.partnerRequired,
        itemNameRequired: t.erp.validation.itemNameRequired,
        priceNonNegative: t.erp.validation.priceNonNegative,
        quantityPositive: t.erp.validation.quantityPositive,
      }),
    ),
  });

  const selectedOrder = useMemo(
    () => orders.find((order) => order.id === selectedOrderId) ?? null,
    [orders, selectedOrderId],
  );
  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusTab !== 'all' && order.status !== statusTab) return false;
      if (typeFilter !== 'all' && order.type !== typeFilter) return false;
      if (!q) return true;
      return (
        order.code.toLowerCase().includes(q) ||
        order.partner.toLowerCase().includes(q) ||
        order.warehouse.toLowerCase().includes(q)
      );
    });
  }, [orders, search, statusTab, typeFilter]);
  const stats = useMemo(() => {
    let pending = 0;
    let processing = 0;
    let activeValue = 0;
    for (const order of orders) {
      if (order.status === 'pending') pending += 1;
      if (order.status === 'processing') processing += 1;
      if (order.status !== 'cancelled') activeValue += getOrderTotal(order);
    }
    return { pending, processing, activeValue, total: orders.length };
  }, [orders]);

  const getStatusLabel = (status: OrderStatus) => {
    if (status === 'pending') return t.erp.orders.statusPending;
    if (status === 'processing') return t.erp.orders.statusProcessing;
    if (status === 'completed') return t.erp.orders.statusCompleted;
    return t.erp.orders.statusCancelled;
  };

  const handleUpdateStatus = (orderId: string, nextStatus: OrderStatus) => {
    setOrders((prev) =>
      prev.map((order) => (order.id === orderId ? { ...order, status: nextStatus } : order)),
    );
    toast.success(t.erp.orders.statusUpdatedToast);
  };

  const handleCreateOrder = (values: OrderFormValues) => {
    const today = new Date().toISOString().slice(0, 10);
    const prefix = values.type === 'sales' ? 'SO' : 'PO';
    const seq = String(orders.length + 420).padStart(4, '0');
    const newOrder: ErpOrder = {
      orderDate: today,
      status: 'pending',
      type: values.type,
      expectedDate: today,
      id: createErpId('ord'),
      partner: values.partner,
      warehouse: values.warehouse,
      code: `${prefix}-2026-${seq}`,
      contactEmail: values.contactEmail || 'orders@partner.example',
      items: [
        {
          sku: 'MK-CUSTOM-01',
          name: values.itemName,
          quantity: Number(values.quantity),
          unitPrice: Number(values.unitPrice),
        },
      ],
    };
    setOrders((prev) => [newOrder, ...prev]);
    orderForm.reset(DEFAULT_FORM_VALUES);
    setIsCreateOpen(false);
    toast.success(t.erp.orders.createdToast);
  };

  return (
    <div className="@container/main flex min-w-0 flex-col gap-5 sm:gap-6">
      <PageHeader
        title={t.erp.orders.title}
        description={t.erp.orders.description}
        icon={<ShoppingCart className="size-5" />}
        actions={
          <Button
            className="gap-1.5"
            onClick={() => {
              orderForm.reset(DEFAULT_FORM_VALUES);
              setIsCreateOpen(true);
            }}
          >
            <Plus className="size-4" />
            <span>{t.erp.orders.newOrder}</span>
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <ErpStatCard
          value={stats.total}
          label={t.erp.orders.kpiTotalOrders}
          hint={t.erp.orders.kpiCurrentPeriod}
          icon={<ShoppingCart className="size-4.5" />}
        />
        <ErpStatCard
          tone="warning"
          value={stats.pending}
          label={t.erp.orders.kpiPending}
          hint={t.erp.orders.kpiAwaitingReview}
          icon={<Clock className="size-4.5" />}
        />
        <ErpStatCard
          value={stats.processing}
          hint={t.erp.orders.kpiInTransit}
          label={t.erp.orders.kpiProcessing}
          icon={<Truck className="size-4.5" />}
        />
        <ErpStatCard
          tone="success"
          label={t.erp.orders.kpiOrderValue}
          hint={t.erp.orders.kpiExclCancelled}
          icon={<CircleDollarSign className="size-4.5" />}
          value={formatCurrencyVnd(stats.activeValue, locale)}
        />
      </div>

      <Card className="gap-0 overflow-hidden py-0">
        <div className="flex flex-col gap-3 border-b p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <Tabs
              value={statusTab}
              className="w-full lg:w-auto"
              onValueChange={(value) => setStatusTab(value as 'all' | OrderStatus)}
            >
              <TabsList className="flex h-auto w-full flex-wrap justify-start lg:w-auto">
                <TabsTrigger value="all">{t.erp.orders.statusAll}</TabsTrigger>
                <TabsTrigger value="pending">{t.erp.orders.statusPending}</TabsTrigger>
                <TabsTrigger value="processing">{t.erp.orders.statusProcessing}</TabsTrigger>
                <TabsTrigger value="completed">{t.erp.orders.statusCompleted}</TabsTrigger>
                <TabsTrigger value="cancelled">{t.erp.orders.statusCancelled}</TabsTrigger>
              </TabsList>
            </Tabs>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <SearchInput
                value={search}
                onChange={setSearch}
                onClear={() => setSearch('')}
                containerClassName="w-full sm:w-64"
                clearLabel={t.erp.common.clearSearch}
                placeholder={t.erp.orders.searchPlaceholder}
              />
              <Select
                value={typeFilter}
                onValueChange={(value) => setTypeFilter(value as 'all' | OrderType)}
              >
                <SelectTrigger className="h-9 w-full sm:w-[155px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t.erp.orders.typeAll}</SelectItem>
                  <SelectItem value="sales">{t.erp.orders.typeSales}</SelectItem>
                  <SelectItem value="purchase">{t.erp.orders.typePurchase}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        <CardContent className="p-0">
          {filteredOrders.length === 0 ? (
            <EmptyState
              title={t.erp.common.noResultsTitle}
              icon={<ShoppingCart className="size-5" />}
              description={t.erp.common.noResultsDescription}
            />
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t.erp.orders.colCode}</TableHead>
                    <TableHead className="hidden sm:table-cell">{t.erp.orders.colType}</TableHead>
                    <TableHead>{t.erp.orders.colPartner}</TableHead>
                    <TableHead className="hidden md:table-cell">{t.erp.orders.colDate}</TableHead>
                    <TableHead className="hidden text-center lg:table-cell">
                      {t.erp.orders.colItems}
                    </TableHead>
                    <TableHead className="text-right">{t.erp.orders.colTotal}</TableHead>
                    <TableHead>{t.erp.orders.colStatus}</TableHead>
                    <TableHead className="text-right">{t.erp.common.actions}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredOrders.map((order) => (
                    <TableRow key={order.id}>
                      <TableCell className="font-mono text-xs font-medium">{order.code}</TableCell>
                      <TableCell className="hidden sm:table-cell">
                        <Badge variant="secondary" className="text-[11px]">
                          {order.type === 'sales'
                            ? t.erp.orders.typeSales
                            : t.erp.orders.typePurchase}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="min-w-[160px]">
                          <p className="text-sm font-medium">{order.partner}</p>
                          <p className="text-muted-foreground text-xs">{order.warehouse}</p>
                        </div>
                      </TableCell>
                      <TableCell className="hidden text-sm tabular-nums md:table-cell">
                        {order.orderDate}
                      </TableCell>
                      <TableCell className="hidden text-center text-sm tabular-nums lg:table-cell">
                        {order.items.length}
                      </TableCell>
                      <TableCell className="text-right text-sm font-medium tabular-nums">
                        {formatCurrencyVnd(getOrderTotal(order), locale)}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={ORDER_STATUS_CLASSES[order.status]}>
                          {getStatusLabel(order.status)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs"
                          onClick={() => setSelectedOrderId(order.id)}
                        >
                          {t.erp.common.view}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <p className="text-muted-foreground text-xs">{t.erp.common.demoNotice}</p>

      <Dialog
        open={Boolean(selectedOrder)}
        onOpenChange={(open) => {
          if (!open) setSelectedOrderId(null);
        }}
      >
        <DialogContent className="sm:max-w-xl">
          {selectedOrder && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2">
                  <DialogTitle className="font-mono">{selectedOrder.code}</DialogTitle>
                  <Badge variant="outline" className={ORDER_STATUS_CLASSES[selectedOrder.status]}>
                    {getStatusLabel(selectedOrder.status)}
                  </Badge>
                </div>
                <DialogDescription>
                  {selectedOrder.partner} · {selectedOrder.contactEmail}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4">
                <div className="grid gap-2 rounded-lg border p-3 text-sm sm:grid-cols-3">
                  <div>
                    <p className="text-muted-foreground text-xs">{t.erp.orders.colDate}</p>
                    <p className="font-medium tabular-nums">{selectedOrder.orderDate}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground text-xs">{t.erp.orders.expectedDate}</p>
                    <p className="font-medium tabular-nums">{selectedOrder.expectedDate}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground text-xs">{t.erp.common.warehouse}</p>
                    <p className="font-mono text-xs font-medium">{selectedOrder.warehouse}</p>
                  </div>
                </div>

                {selectedOrder.notes && (
                  <p className="text-muted-foreground bg-muted/50 rounded-lg px-3 py-2 text-xs">
                    <span className="text-foreground font-medium">{t.erp.orders.notes}:</span>{' '}
                    {selectedOrder.notes}
                  </p>
                )}

                <div className="overflow-hidden rounded-lg border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t.erp.orders.colItemName}</TableHead>
                        <TableHead className="text-right">{t.erp.orders.colQty}</TableHead>
                        <TableHead className="text-right">{t.erp.orders.colPrice}</TableHead>
                        <TableHead className="text-right">{t.erp.orders.colLineTotal}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {selectedOrder.items.map((item, idx) => (
                        <TableRow key={`${item.sku}-${idx}`}>
                          <TableCell>
                            <p className="text-sm font-medium">{item.name}</p>
                            <p className="text-muted-foreground font-mono text-[11px]">
                              {item.sku}
                            </p>
                          </TableCell>
                          <TableCell className="text-right tabular-nums">{item.quantity}</TableCell>
                          <TableCell className="text-right text-sm tabular-nums">
                            {formatCurrencyVnd(item.unitPrice, locale)}
                          </TableCell>
                          <TableCell className="text-right text-sm font-medium tabular-nums">
                            {formatCurrencyVnd(item.quantity * item.unitPrice, locale)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                <div className="flex items-center justify-between border-t pt-3">
                  <span className="text-muted-foreground text-sm font-medium">
                    {t.erp.orders.grandTotal}
                  </span>
                  <span className="text-lg font-semibold tabular-nums">
                    {formatCurrencyVnd(getOrderTotal(selectedOrder), locale)}
                  </span>
                </div>
              </div>

              <DialogFooter className="flex-wrap gap-2">
                {selectedOrder.status === 'pending' && (
                  <>
                    <Button
                      variant="outline"
                      onClick={() => handleUpdateStatus(selectedOrder.id, 'cancelled')}
                    >
                      {t.erp.orders.actionCancel}
                    </Button>
                    <Button onClick={() => handleUpdateStatus(selectedOrder.id, 'processing')}>
                      {t.erp.orders.actionApprove}
                    </Button>
                  </>
                )}
                {selectedOrder.status === 'processing' && (
                  <Button onClick={() => handleUpdateStatus(selectedOrder.id, 'completed')}>
                    {t.erp.orders.actionComplete}
                  </Button>
                )}
                <Button variant="outline" onClick={() => setSelectedOrderId(null)}>
                  {t.erp.common.close}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={isCreateOpen}
        onOpenChange={(nextOpen) => {
          if (nextOpen) {
            orderForm.reset(DEFAULT_FORM_VALUES);
          }
          setIsCreateOpen(nextOpen);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t.erp.orders.newDialogTitle}</DialogTitle>
            <DialogDescription>{t.erp.orders.newDialogDescription}</DialogDescription>
          </DialogHeader>
          <Form {...orderForm}>
            <form
              noValidate
              id="order-form"
              className="space-y-4"
              onSubmit={orderForm.handleSubmit(handleCreateOrder)}
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <FormField
                  name="type"
                  control={orderForm.control}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t.erp.orders.fieldType}</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="sales">{t.erp.orders.typeSales}</SelectItem>
                          <SelectItem value="purchase">{t.erp.orders.typePurchase}</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  name="warehouse"
                  control={orderForm.control}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t.erp.orders.fieldWarehouse}</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="WH-HCM-01">WH-HCM-01</SelectItem>
                          <SelectItem value="WH-HN-02">WH-HN-02</SelectItem>
                          <SelectItem value="WH-DN-01">WH-DN-01</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                name="partner"
                control={orderForm.control}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t.erp.orders.fieldPartner}</FormLabel>
                    <FormControl>
                      <Input maxLength={120} placeholder="Nova Logistics JSC" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                name="contactEmail"
                control={orderForm.control}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t.erp.orders.fieldEmail}</FormLabel>
                    <FormControl>
                      <Input
                        type="email"
                        maxLength={120}
                        placeholder="orders@novalogistics.example"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                name="itemName"
                control={orderForm.control}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t.erp.orders.fieldItemName}</FormLabel>
                    <FormControl>
                      <Input
                        maxLength={150}
                        placeholder="Industrial Barcode Scanner Pro"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid gap-3 sm:grid-cols-2">
                <FormField
                  name="quantity"
                  control={orderForm.control}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t.erp.orders.fieldQuantity}</FormLabel>
                      <FormControl>
                        <Input min={1} step={1} type="number" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  name="unitPrice"
                  control={orderForm.control}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t.erp.orders.fieldUnitPrice}</FormLabel>
                      <FormControl>
                        <Input min={0} type="number" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </form>
          </Form>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)}>
              {t.erp.common.cancel}
            </Button>
            <Button type="submit" form="order-form">
              {t.erp.common.create}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
