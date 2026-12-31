'use client';

import { z } from 'zod';
import { toast } from 'sonner';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Check, Wallet, Landmark, TrendingUp, AlertCircle, TrendingDown } from 'lucide-react';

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
  type ErpInvoice,
  INITIAL_INVOICES,
  MONTHLY_CASHFLOW,
  formatCurrencyVnd,
  type InvoiceStatus,
  type InvoiceDirection,
} from '@/app/(private)/erp/_lib/erp-mock-data';
import { useI18n } from '@/providers/i18n-provider';
import { PageHeader } from '@/components/ui/page-header';
import { SearchInput } from '@/components/ui/search-input';
import { EmptyState } from '@/components/ui/state-display';
import { ErpStatCard } from '@/app/(private)/erp/_components/erp-stat-card';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

const INVOICE_STATUS_CLASSES: Record<InvoiceStatus, string> = {
  overdue: 'border-destructive/25 bg-destructive/10 text-destructive',
  pending: 'border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-400',
  paid: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
};

function createFinanceSchema(messages: {
  nameMinLength: string;
  amountPositive: string;
  dueDateRequired: string;
  partnerRequired: string;
  categoryRequired: string;
}) {
  return z.object({
    paymentMethod: z.string().min(1),
    direction: z.enum(['income', 'expense']),
    dueDate: z.string().trim().min(1, messages.dueDateRequired),
    partner: z
      .string()
      .trim()
      .min(1, messages.partnerRequired)
      .min(2, messages.nameMinLength)
      .max(120),
    category: z
      .string()
      .trim()
      .min(1, messages.categoryRequired)
      .min(2, messages.nameMinLength)
      .max(80),
    amount: z
      .string()
      .trim()
      .refine(
        (value) => value !== '' && Number.isFinite(Number(value)) && Number(value) > 0,
        messages.amountPositive,
      ),
  });
}

type FinanceFormValues = z.infer<ReturnType<typeof createFinanceSchema>>;

const DEFAULT_FORM_VALUES: FinanceFormValues = {
  partner: '',
  amount: '12000000',
  direction: 'income',
  dueDate: '2027-01-15',
  category: 'Product Sales',
  paymentMethod: 'Bank Transfer',
};

export default function FinancePage() {
  const { t, locale } = useI18n();

  const [search, setSearch] = useState('');
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [invoices, setInvoices] = useState<ErpInvoice[]>(INITIAL_INVOICES);
  const [statusFilter, setStatusFilter] = useState<'all' | InvoiceStatus>('all');
  const [directionFilter, setDirectionFilter] = useState<'all' | InvoiceDirection>('all');

  const financeForm = useForm<FinanceFormValues>({
    defaultValues: DEFAULT_FORM_VALUES,
    resolver: zodResolver(
      createFinanceSchema({
        nameMinLength: t.erp.validation.nameMinLength,
        amountPositive: t.erp.validation.amountPositive,
        dueDateRequired: t.erp.validation.dueDateRequired,
        partnerRequired: t.erp.validation.partnerRequired,
        categoryRequired: t.erp.validation.categoryRequired,
      }),
    ),
  });

  const stats = useMemo(() => {
    let income = 0;
    let expense = 0;
    let overdue = 0;
    for (const inv of invoices) {
      if (inv.direction === 'income') income += inv.amount;
      else expense += inv.amount;
      if (inv.status === 'overdue') overdue += 1;
    }
    return { income, expense, overdue, net: income - expense };
  }, [invoices]);
  const filteredInvoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (directionFilter !== 'all' && inv.direction !== directionFilter) return false;
      if (statusFilter !== 'all' && inv.status !== statusFilter) return false;
      if (!q) return true;
      return (
        inv.code.toLowerCase().includes(q) ||
        inv.partner.toLowerCase().includes(q) ||
        inv.category.toLowerCase().includes(q)
      );
    });
  }, [invoices, search, directionFilter, statusFilter]);
  const maxCashflow = useMemo(
    () => Math.max(1, ...MONTHLY_CASHFLOW.flatMap((entry) => [entry.income, entry.expense])),
    [],
  );

  const getStatusLabel = (status: InvoiceStatus) => {
    if (status === 'paid') return t.erp.finance.statusPaid;
    if (status === 'pending') return t.erp.finance.statusPending;
    return t.erp.finance.statusOverdue;
  };

  const handleMarkPaid = (id: string) => {
    setInvoices((prev) => prev.map((inv) => (inv.id === id ? { ...inv, status: 'paid' } : inv)));
    toast.success(t.erp.finance.paidToast);
  };

  const handleRecordEntry = (values: FinanceFormValues) => {
    const today = new Date().toISOString().slice(0, 10);
    const prefix = values.direction === 'income' ? 'INV' : 'BILL';
    const seq = String(invoices.length + 890).padStart(4, '0');
    const newInvoice: ErpInvoice = {
      issueDate: today,
      status: 'pending',
      id: createErpId('fin'),
      dueDate: values.dueDate,
      partner: values.partner,
      category: values.category,
      direction: values.direction,
      amount: Number(values.amount),
      code: `${prefix}-2026-${seq}`,
      paymentMethod: values.paymentMethod,
    };
    setInvoices((prev) => [newInvoice, ...prev]);
    financeForm.reset(DEFAULT_FORM_VALUES);
    setIsAddOpen(false);
    toast.success(t.erp.finance.recordedToast);
  };

  return (
    <div className="@container/main flex min-w-0 flex-col gap-5 sm:gap-6">
      <PageHeader
        title={t.erp.finance.title}
        icon={<Landmark className="size-5" />}
        description={t.erp.finance.description}
        actions={
          <Button
            className="gap-1.5"
            onClick={() => {
              financeForm.reset(DEFAULT_FORM_VALUES);
              setIsAddOpen(true);
            }}
          >
            <Plus className="size-4" />
            <span>{t.erp.finance.recordEntry}</span>
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <ErpStatCard
          tone="success"
          label={t.erp.finance.kpiRevenue}
          hint={t.erp.finance.kpiIncomeHint}
          icon={<TrendingUp className="size-4.5" />}
          value={formatCurrencyVnd(stats.income, locale)}
        />
        <ErpStatCard
          tone="warning"
          label={t.erp.finance.kpiExpenses}
          hint={t.erp.finance.kpiExpenseHint}
          icon={<TrendingDown className="size-4.5" />}
          value={formatCurrencyVnd(stats.expense, locale)}
        />
        <ErpStatCard
          hint={t.erp.finance.kpiNetHint}
          label={t.erp.finance.kpiNetCashflow}
          icon={<Wallet className="size-4.5" />}
          tone={stats.net >= 0 ? 'default' : 'danger'}
          value={formatCurrencyVnd(stats.net, locale)}
        />
        <ErpStatCard
          tone="danger"
          value={stats.overdue}
          label={t.erp.finance.kpiOverdue}
          hint={t.erp.finance.kpiOverdueHint}
          icon={<AlertCircle className="size-4.5" />}
        />
      </div>

      <Card className="py-0">
        <CardHeader className="flex flex-col gap-2 border-b px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">{t.erp.finance.chartTitle}</CardTitle>
            <CardDescription>{t.erp.finance.chartDescription}</CardDescription>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-emerald-500" />
              <span className="text-muted-foreground">{t.erp.finance.legendIncome}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="bg-primary/60 size-2.5 rounded-sm" />
              <span className="text-muted-foreground">{t.erp.finance.legendExpense}</span>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-5">
          <div className="grid grid-cols-6 items-end gap-3 sm:gap-5">
            {MONTHLY_CASHFLOW.map((entry) => {
              const incomePct = Math.round((entry.income / maxCashflow) * 100);
              const expensePct = Math.round((entry.expense / maxCashflow) * 100);
              return (
                <div key={entry.month} className="flex flex-col items-center gap-2">
                  <div className="flex h-36 w-full items-end justify-center gap-1.5 sm:h-40 sm:gap-2">
                    <div
                      style={{ height: `${incomePct}%` }}
                      className="w-3 rounded-t-md bg-emerald-500 transition-all sm:w-5"
                      title={`${entry.month} ${t.erp.finance.legendIncome}: ${formatCurrencyVnd(entry.income, locale)}`}
                    />
                    <div
                      style={{ height: `${expensePct}%` }}
                      className="bg-primary/60 w-3 rounded-t-md transition-all sm:w-5"
                      title={`${entry.month} ${t.erp.finance.legendExpense}: ${formatCurrencyVnd(entry.expense, locale)}`}
                    />
                  </div>
                  <span className="text-muted-foreground text-xs font-medium">{entry.month}</span>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <Card className="gap-0 overflow-hidden py-0">
        <div className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center sm:justify-between">
          <SearchInput
            value={search}
            onChange={setSearch}
            onClear={() => setSearch('')}
            clearLabel={t.erp.common.clearSearch}
            containerClassName="w-full sm:max-w-xs"
            placeholder={t.erp.finance.searchPlaceholder}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={directionFilter}
              onValueChange={(value) => setDirectionFilter(value as 'all' | InvoiceDirection)}
            >
              <SelectTrigger className="h-9 w-[145px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t.erp.finance.directionAll}</SelectItem>
                <SelectItem value="income">{t.erp.finance.directionIncome}</SelectItem>
                <SelectItem value="expense">{t.erp.finance.directionExpense}</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={statusFilter}
              onValueChange={(value) => setStatusFilter(value as 'all' | InvoiceStatus)}
            >
              <SelectTrigger className="h-9 w-[155px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t.erp.finance.statusAll}</SelectItem>
                <SelectItem value="paid">{t.erp.finance.statusPaid}</SelectItem>
                <SelectItem value="pending">{t.erp.finance.statusPending}</SelectItem>
                <SelectItem value="overdue">{t.erp.finance.statusOverdue}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <CardContent className="p-0">
          {filteredInvoices.length === 0 ? (
            <EmptyState
              title={t.erp.common.noResultsTitle}
              icon={<Landmark className="size-5" />}
              description={t.erp.common.noResultsDescription}
            />
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t.erp.finance.colCode}</TableHead>
                    <TableHead className="hidden sm:table-cell">{t.erp.finance.colType}</TableHead>
                    <TableHead>{t.erp.finance.colPartner}</TableHead>
                    <TableHead className="hidden md:table-cell">
                      {t.erp.finance.colCategory}
                    </TableHead>
                    <TableHead className="hidden lg:table-cell">
                      {t.erp.finance.colDueDate}
                    </TableHead>
                    <TableHead className="text-right">{t.erp.finance.colAmount}</TableHead>
                    <TableHead>{t.erp.finance.colStatus}</TableHead>
                    <TableHead className="text-right">{t.erp.common.actions}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredInvoices.map((inv) => (
                    <TableRow key={inv.id}>
                      <TableCell className="font-mono text-xs font-medium">{inv.code}</TableCell>
                      <TableCell className="hidden sm:table-cell">
                        <Badge variant="secondary" className="text-[11px]">
                          {inv.direction === 'income'
                            ? t.erp.finance.directionIncome
                            : t.erp.finance.directionExpense}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="min-w-[160px]">
                          <p className="text-sm font-medium">{inv.partner}</p>
                          <p className="text-muted-foreground text-xs">{inv.paymentMethod}</p>
                        </div>
                      </TableCell>
                      <TableCell className="hidden text-sm md:table-cell">{inv.category}</TableCell>
                      <TableCell className="hidden text-sm tabular-nums lg:table-cell">
                        {inv.dueDate}
                      </TableCell>
                      <TableCell
                        className={
                          inv.direction === 'income'
                            ? 'text-right text-sm font-medium text-emerald-600 tabular-nums dark:text-emerald-400'
                            : 'text-right text-sm font-medium text-rose-600 tabular-nums dark:text-rose-400'
                        }
                      >
                        {inv.direction === 'income' ? '+' : '-'}
                        {formatCurrencyVnd(inv.amount, locale)}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={INVOICE_STATUS_CLASSES[inv.status]}>
                          {getStatusLabel(inv.status)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        {inv.status !== 'paid' && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 gap-1 text-xs"
                            onClick={() => handleMarkPaid(inv.id)}
                          >
                            <Check className="size-3.5" />
                            <span>{t.erp.finance.markPaid}</span>
                          </Button>
                        )}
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
        open={isAddOpen}
        onOpenChange={(nextOpen) => {
          if (nextOpen) {
            financeForm.reset(DEFAULT_FORM_VALUES);
          }
          setIsAddOpen(nextOpen);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t.erp.finance.recordDialogTitle}</DialogTitle>
            <DialogDescription>{t.erp.finance.recordDialogDescription}</DialogDescription>
          </DialogHeader>
          <Form {...financeForm}>
            <form
              noValidate
              id="finance-form"
              className="space-y-4"
              onSubmit={financeForm.handleSubmit(handleRecordEntry)}
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <FormField
                  name="direction"
                  control={financeForm.control}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t.erp.finance.fieldDirection}</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="income">{t.erp.finance.directionIncome}</SelectItem>
                          <SelectItem value="expense">{t.erp.finance.directionExpense}</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  name="paymentMethod"
                  control={financeForm.control}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t.erp.finance.fieldMethod}</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="Bank Transfer">Bank Transfer</SelectItem>
                          <SelectItem value="Corporate Card">Corporate Card</SelectItem>
                          <SelectItem value="Cash">Cash</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                name="partner"
                control={financeForm.control}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t.erp.finance.fieldPartner}</FormLabel>
                    <FormControl>
                      <Input maxLength={120} placeholder="Mekong Distribution JSC" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid gap-3 sm:grid-cols-2">
                <FormField
                  name="category"
                  control={financeForm.control}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t.erp.finance.fieldCategory}</FormLabel>
                      <FormControl>
                        <Input maxLength={80} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  name="dueDate"
                  control={financeForm.control}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t.erp.finance.fieldDueDate}</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                name="amount"
                control={financeForm.control}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t.erp.finance.fieldAmount}</FormLabel>
                    <FormControl>
                      <Input min={0} type="number" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </form>
          </Form>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setIsAddOpen(false)}>
              {t.erp.common.cancel}
            </Button>
            <Button type="submit" form="finance-form">
              {t.erp.common.save}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
