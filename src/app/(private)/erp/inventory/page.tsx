'use client';

import {
  Plus,
  Boxes,
  Package,
  PackageX,
  AlertTriangle,
  ArrowUpCircle,
  CircleDollarSign,
} from 'lucide-react';
import { z } from 'zod';
import { toast } from 'sonner';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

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
  getStockStatus,
  type StockStatus,
  formatCurrencyVnd,
  INITIAL_INVENTORY,
  type InventoryItem,
} from '@/app/(private)/erp/_lib/erp-mock-data';
import { useI18n } from '@/providers/i18n-provider';
import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { SearchInput } from '@/components/ui/search-input';
import { EmptyState } from '@/components/ui/state-display';
import { ErpStatCard } from '@/app/(private)/erp/_components/erp-stat-card';

const STOCK_BADGE_CLASSES: Record<StockStatus, string> = {
  out_of_stock: 'border-destructive/25 bg-destructive/10 text-destructive',
  low_stock: 'border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-400',
  in_stock: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
};

const SKU_REGEX = /^[A-Za-z0-9-_]+$/;

function createInventorySchema(messages: {
  skuFormat: string;
  skuRequired: string;
  nameRequired: string;
  nameMinLength: string;
  priceNonNegative: string;
  quantityNonNegative: string;
}) {
  return z.object({
    category: z.string().min(1),
    warehouse: z.string().min(1),
    supplier: z.string().trim().max(100),
    name: z.string().trim().min(1, messages.nameRequired).min(2, messages.nameMinLength).max(120),
    sku: z
      .string()
      .trim()
      .min(1, messages.skuRequired)
      .max(32)
      .regex(SKU_REGEX, messages.skuFormat),
    unitPrice: z
      .string()
      .trim()
      .refine(
        (value) => value !== '' && Number.isFinite(Number(value)) && Number(value) >= 0,
        messages.priceNonNegative,
      ),
    quantity: z
      .string()
      .trim()
      .refine(
        (value) => value !== '' && Number.isInteger(Number(value)) && Number(value) >= 0,
        messages.quantityNonNegative,
      ),
    reorderLevel: z
      .string()
      .trim()
      .refine(
        (value) => value !== '' && Number.isInteger(Number(value)) && Number(value) >= 0,
        messages.quantityNonNegative,
      ),
  });
}

type InventoryFormValues = z.infer<ReturnType<typeof createInventorySchema>>;

const DEFAULT_FORM_VALUES: InventoryFormValues = {
  sku: '',
  name: '',
  supplier: '',
  quantity: '25',
  reorderLevel: '10',
  unitPrice: '500000',
  warehouse: 'WH-HCM-01',
  category: 'Electronics',
};

export default function InventoryPage() {
  const { t, locale } = useI18n();

  const [search, setSearch] = useState('');
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [items, setItems] = useState<InventoryItem[]>(INITIAL_INVENTORY);
  const [statusFilter, setStatusFilter] = useState<'all' | StockStatus>('all');

  const inventoryForm = useForm<InventoryFormValues>({
    defaultValues: DEFAULT_FORM_VALUES,
    resolver: zodResolver(
      createInventorySchema({
        skuFormat: t.erp.validation.skuFormat,
        skuRequired: t.erp.validation.skuRequired,
        nameRequired: t.erp.validation.nameRequired,
        nameMinLength: t.erp.validation.nameMinLength,
        priceNonNegative: t.erp.validation.priceNonNegative,
        quantityNonNegative: t.erp.validation.quantityNonNegative,
      }),
    ),
  });

  const categories = useMemo(
    () => Array.from(new Set(items.map((item) => item.category))).sort(),
    [items],
  );
  const stats = useMemo(() => {
    let totalValue = 0;
    let lowStock = 0;
    let outOfStock = 0;
    for (const item of items) {
      totalValue += item.quantity * item.unitPrice;
      const status = getStockStatus(item.quantity, item.reorderLevel);
      if (status === 'low_stock') lowStock += 1;
      if (status === 'out_of_stock') outOfStock += 1;
    }
    return { lowStock, outOfStock, totalValue, totalSkus: items.length };
  }, [items]);
  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      const status = getStockStatus(item.quantity, item.reorderLevel);
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.sku.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.supplier.toLowerCase().includes(q) ||
        item.warehouse.toLowerCase().includes(q)
      );
    });
  }, [items, search, categoryFilter, statusFilter]);

  const getStatusLabel = (status: StockStatus) => {
    if (status === 'in_stock') return t.erp.inventory.statusInStock;
    if (status === 'low_stock') return t.erp.inventory.statusLowStock;
    return t.erp.inventory.statusOutOfStock;
  };

  const handleRestock = (id: string) => {
    const today = new Date().toISOString().slice(0, 10);
    setItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, updatedAt: today, quantity: item.quantity + 10 } : item,
      ),
    );
  };

  const handleCreateItem = (values: InventoryFormValues) => {
    const today = new Date().toISOString().slice(0, 10);
    const newItem: InventoryItem = {
      unit: 'pcs',
      updatedAt: today,
      name: values.name,
      id: createErpId('inv'),
      category: values.category,
      warehouse: values.warehouse,
      sku: values.sku.toUpperCase(),
      quantity: Number(values.quantity),
      unitPrice: Number(values.unitPrice),
      reorderLevel: Number(values.reorderLevel),
      supplier: values.supplier || 'Internal Supply',
    };
    setItems((prev) => [newItem, ...prev]);
    inventoryForm.reset(DEFAULT_FORM_VALUES);
    setIsAddOpen(false);
    toast.success(t.erp.inventory.addedToast);
  };

  return (
    <div className="@container/main flex min-w-0 flex-col gap-5 sm:gap-6">
      <PageHeader
        title={t.erp.inventory.title}
        icon={<Boxes className="size-5" />}
        description={t.erp.inventory.description}
        actions={
          <Button
            className="gap-1.5"
            onClick={() => {
              inventoryForm.reset(DEFAULT_FORM_VALUES);
              setIsAddOpen(true);
            }}
          >
            <Plus className="size-4" />
            <span>{t.erp.inventory.addItem}</span>
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <ErpStatCard
          value={stats.totalSkus}
          label={t.erp.inventory.kpiTotalSkus}
          hint={t.erp.inventory.kpiAllWarehouses}
          icon={<Package className="size-4.5" />}
        />
        <ErpStatCard
          tone="success"
          label={t.erp.inventory.kpiStockValue}
          hint={t.erp.inventory.kpiEstimatedCost}
          icon={<CircleDollarSign className="size-4.5" />}
          value={formatCurrencyVnd(stats.totalValue, locale)}
        />
        <ErpStatCard
          tone="warning"
          value={stats.lowStock}
          label={t.erp.inventory.kpiLowStock}
          hint={t.erp.inventory.kpiNeedsReorder}
          icon={<AlertTriangle className="size-4.5" />}
        />
        <ErpStatCard
          tone="danger"
          value={stats.outOfStock}
          label={t.erp.inventory.kpiOutOfStock}
          icon={<PackageX className="size-4.5" />}
          hint={t.erp.inventory.kpiImmediateAction}
        />
      </div>

      <Card className="gap-0 overflow-hidden py-0">
        <div className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center sm:justify-between">
          <SearchInput
            value={search}
            onChange={setSearch}
            onClear={() => setSearch('')}
            clearLabel={t.erp.common.clearSearch}
            containerClassName="w-full sm:max-w-xs"
            placeholder={t.erp.inventory.searchPlaceholder}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="h-9 w-[160px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t.erp.inventory.categoryAll}</SelectItem>
                {categories.map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    {cat}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={statusFilter}
              onValueChange={(value) => setStatusFilter(value as 'all' | StockStatus)}
            >
              <SelectTrigger className="h-9 w-[150px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t.erp.inventory.statusAll}</SelectItem>
                <SelectItem value="in_stock">{t.erp.inventory.statusInStock}</SelectItem>
                <SelectItem value="low_stock">{t.erp.inventory.statusLowStock}</SelectItem>
                <SelectItem value="out_of_stock">{t.erp.inventory.statusOutOfStock}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <CardContent className="p-0">
          {filteredItems.length === 0 ? (
            <EmptyState
              icon={<Boxes className="size-5" />}
              title={t.erp.common.noResultsTitle}
              description={t.erp.common.noResultsDescription}
            />
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t.erp.inventory.colSku}</TableHead>
                    <TableHead>{t.erp.inventory.colProduct}</TableHead>
                    <TableHead className="hidden md:table-cell">
                      {t.erp.inventory.colCategory}
                    </TableHead>
                    <TableHead className="hidden sm:table-cell">
                      {t.erp.inventory.colWarehouse}
                    </TableHead>
                    <TableHead>{t.erp.inventory.colQuantity}</TableHead>
                    <TableHead className="hidden text-right lg:table-cell">
                      {t.erp.inventory.colUnitPrice}
                    </TableHead>
                    <TableHead>{t.erp.inventory.colStatus}</TableHead>
                    <TableHead className="text-right">{t.erp.common.actions}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredItems.map((item) => {
                    const status = getStockStatus(item.quantity, item.reorderLevel);
                    const ratio = Math.min(
                      100,
                      item.reorderLevel > 0
                        ? Math.round((item.quantity / (item.reorderLevel * 3)) * 100)
                        : 100,
                    );
                    return (
                      <TableRow key={item.id}>
                        <TableCell className="font-mono text-xs font-medium">{item.sku}</TableCell>
                        <TableCell>
                          <div className="min-w-[180px]">
                            <p className="text-sm font-medium">{item.name}</p>
                            <p className="text-muted-foreground text-xs">{item.supplier}</p>
                          </div>
                        </TableCell>
                        <TableCell className="hidden text-sm md:table-cell">
                          {item.category}
                        </TableCell>
                        <TableCell className="hidden sm:table-cell">
                          <Badge variant="outline" className="font-mono text-[11px]">
                            {item.warehouse}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex min-w-[110px] flex-col gap-1">
                            <span className="text-sm font-medium tabular-nums">
                              {item.quantity}{' '}
                              <span className="text-muted-foreground text-xs">{item.unit}</span>
                            </span>
                            <div className="bg-muted h-1.5 w-20 overflow-hidden rounded-full">
                              <div
                                style={{ width: `${ratio}%` }}
                                className={
                                  status === 'out_of_stock'
                                    ? 'bg-destructive h-full'
                                    : status === 'low_stock'
                                      ? 'h-full bg-amber-500'
                                      : 'h-full bg-emerald-500'
                                }
                              />
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="hidden text-right text-sm tabular-nums lg:table-cell">
                          {formatCurrencyVnd(item.unitPrice, locale)}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className={STOCK_BADGE_CLASSES[status]}>
                            {getStatusLabel(status)}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 gap-1 text-xs"
                            onClick={() => handleRestock(item.id)}
                          >
                            <ArrowUpCircle className="size-3.5" />
                            <span>{t.erp.inventory.restockAction}</span>
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <p className="text-muted-foreground text-xs">{t.erp.common.demoNotice}</p>

      <Dialog
        open={isAddOpen}
        onOpenChange={(nextOpen) => {
          if (nextOpen) {
            inventoryForm.reset(DEFAULT_FORM_VALUES);
          }
          setIsAddOpen(nextOpen);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t.erp.inventory.addDialogTitle}</DialogTitle>
            <DialogDescription>{t.erp.inventory.addDialogDescription}</DialogDescription>
          </DialogHeader>
          <Form {...inventoryForm}>
            <form
              noValidate
              id="inventory-form"
              className="space-y-4"
              onSubmit={inventoryForm.handleSubmit(handleCreateItem)}
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <FormField
                  name="sku"
                  control={inventoryForm.control}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t.erp.inventory.fieldSku}</FormLabel>
                      <FormControl>
                        <Input maxLength={32} placeholder="MK-EL-1200" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  name="category"
                  control={inventoryForm.control}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t.erp.inventory.fieldCategory}</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="Electronics">Electronics</SelectItem>
                          <SelectItem value="Packaging">Packaging</SelectItem>
                          <SelectItem value="Raw Materials">Raw Materials</SelectItem>
                          <SelectItem value="Office">Office</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                name="name"
                control={inventoryForm.control}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t.erp.inventory.fieldName}</FormLabel>
                    <FormControl>
                      <Input maxLength={120} placeholder="Handheld Label Printer" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid gap-3 sm:grid-cols-2">
                <FormField
                  name="warehouse"
                  control={inventoryForm.control}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t.erp.inventory.fieldWarehouse}</FormLabel>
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
                <FormField
                  name="supplier"
                  control={inventoryForm.control}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t.erp.inventory.fieldSupplier}</FormLabel>
                      <FormControl>
                        <Input maxLength={100} placeholder="VinaTech Hardware" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <FormField
                  name="quantity"
                  control={inventoryForm.control}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t.erp.inventory.fieldQuantity}</FormLabel>
                      <FormControl>
                        <Input min={0} step={1} type="number" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  name="reorderLevel"
                  control={inventoryForm.control}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t.erp.inventory.fieldReorder}</FormLabel>
                      <FormControl>
                        <Input min={0} step={1} type="number" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  name="unitPrice"
                  control={inventoryForm.control}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t.erp.inventory.fieldUnitPrice}</FormLabel>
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
            <Button type="button" variant="outline" onClick={() => setIsAddOpen(false)}>
              {t.erp.common.cancel}
            </Button>
            <Button type="submit" form="inventory-form">
              {t.erp.common.create}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
