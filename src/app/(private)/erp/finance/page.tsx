'use client';

import { toast } from 'sonner';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Clock, Wallet, TrendingUp, ReceiptText, TrendingDown } from 'lucide-react';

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
  ErpStatGridSkeleton,
} from '@/app/(private)/erp/_components/erp-ui';
import { apiClient } from '@/lib/api/api-client';
import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { executeRequest } from '@/lib/api/error-handler';
import { SearchInput } from '@/components/ui/search-input';
import { recordFinanceTransaction } from '@/services/erp-ops';
import type { PaginatedData } from '@/types/api/api-response';
import { formatVnd, formatDate } from '@/lib/formatting/formatters';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { Tabs, TabsList, TabsContent, TabsTrigger } from '@/components/ui/tabs';

interface FinanceSummary {
  netCashFlow: number;
  totalPayments: number;
  totalReceipts: number;
  totalReceivables: number;
}

interface ReceivableItem {
  createdAt: string;
  documentId: string;
  paidAmount: number;
  totalAmount: number;
  customerName: string;
  documentCode: string;
  customerPhone: string;
  remainingAmount: number;
  sourceType: 'SALES_ORDER' | 'REPAIR_ORDER';
}

interface FinanceTx {
  id: string;
  amount: number;
  method: string;
  category: string;
  note: null | string;
  transactionCode: string;
  transactionDate: string;
  type: 'PAYMENT' | 'RECEIPT';
  referenceCode: null | string;
}

const FINANCE_CATEGORY_LABELS: Record<string, string> = {
  OTHER: 'Khác',
  VEHICLE_SALE: 'Bán xe',
  PROCUREMENT: 'Mua hàng',
  SERVICE_REPAIR: 'Dịch vụ sửa chữa',
  OPERATING_EXPENSE: 'Chi phí vận hành',
};

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CARD: 'Thẻ',
  CASH: 'Tiền mặt',
  BANK_TRANSFER: 'Chuyển khoản',
};

const SOURCE_TYPE_LABELS: Record<string, string> = {
  REPAIR_ORDER: 'Lệnh sửa chữa',
  SALES_ORDER: 'Đơn hàng bán xe',
};

export default function ErpFinancePage() {
  const queryClient = useQueryClient();

  const [note, setNote] = useState('');
  const [amount, setAmount] = useState('');
  const [search, setSearch] = useState('');
  // Record receipt/payment dialog
  const [txOpen, setTxOpen] = useState(false);
  const [linkedDocId, setLinkedDocId] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [referenceCode, setReferenceCode] = useState('');
  const [txType, setTxType] = useState<'PAYMENT' | 'RECEIPT'>('RECEIPT');
  const [category, setCategory] = useState<
    'OTHER' | 'PROCUREMENT' | 'VEHICLE_SALE' | 'SERVICE_REPAIR' | 'OPERATING_EXPENSE'
  >('VEHICLE_SALE');
  const [method, setMethod] = useState<'CARD' | 'CASH' | 'BANK_TRANSFER'>('BANK_TRANSFER');

  const receivablesQuery = useQuery({
    queryKey: ['erp', 'finance', 'receivables'],
    queryFn: () =>
      executeRequest<{ items: ReceivableItem[]; totalOutstanding: number }>(() =>
        apiClient.get('/erp/finance/receivables'),
      ),
  });
  const txQuery = useQuery({
    queryKey: ['erp', 'finance', 'transactions'],
    queryFn: () =>
      executeRequest<PaginatedData<FinanceTx>>(() =>
        apiClient.get('/erp/finance/transactions', { params: { page: 1, limit: 50 } }),
      ),
  });
  const summaryQuery = useQuery({
    queryKey: ['erp', 'finance', 'summary'],
    queryFn: () => executeRequest<FinanceSummary>(() => apiClient.get('/erp/finance/summary')),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['erp', 'finance'] });
    queryClient.invalidateQueries({ queryKey: ['erp', 'sales'] });
    queryClient.invalidateQueries({ queryKey: ['erp', 'service'] });
    queryClient.invalidateQueries({ queryKey: ['erp', 'reports'] });
  };

  const recordMut = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Lỗi ghi nhận thu chi'),
    mutationFn: () => {
      const linked = receivablesQuery.data?.items.find((r) => r.documentId === linkedDocId);
      return recordFinanceTransaction({
        method,
        category,
        type: txType,
        amount: Number(amount),
        note: note || undefined,
        referenceCode: referenceCode || undefined,
        salesOrderId:
          txType === 'RECEIPT' && linked?.sourceType === 'SALES_ORDER'
            ? linked.documentId
            : undefined,
        repairOrderId:
          txType === 'RECEIPT' && linked?.sourceType === 'REPAIR_ORDER'
            ? linked.documentId
            : undefined,
      });
    },
    onSuccess: () => {
      toast.success(
        txType === 'RECEIPT' ? 'Đã lập phiếu thu & đối soát công nợ' : 'Đã lập phiếu chi',
      );
      setTxOpen(false);
      setAmount('');
      setLinkedDocId('');
      setReferenceCode('');
      setNote('');
      refresh();
    },
  });

  const allTxs = txQuery.data?.items ?? [];
  const allReceivables = receivablesQuery.data?.items ?? [];
  const qSearch = search.trim().toLowerCase();
  const filteredTxs = allTxs.filter((t) => {
    const matchType = typeFilter === 'ALL' || t.type === typeFilter;
    const matchText =
      !qSearch ||
      t.transactionCode.toLowerCase().includes(qSearch) ||
      (t.note?.toLowerCase().includes(qSearch) ?? false) ||
      (t.referenceCode?.toLowerCase().includes(qSearch) ?? false);
    return matchType && matchText;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tài chính & Thu chi"
        icon={<Wallet className="size-5" />}
        description="Quản lý phiếu thu/chi, sổ quỹ và đối soát công nợ từ đơn hàng bán xe & dịch vụ."
        actions={
          <Dialog open={txOpen} onOpenChange={setTxOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="size-4" />
                Lập phiếu thu / chi
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>Lập phiếu thu / chi mới</DialogTitle>
                <DialogDescription>
                  Ghi nhận giao dịch sổ quỹ và tự động đối soát công nợ nếu chọn chứng từ.
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-3 py-2">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <Label>Loại phiếu</Label>
                    <Select
                      value={txType}
                      onValueChange={(v) => {
                        const next = v as 'PAYMENT' | 'RECEIPT';
                        setTxType(next);
                        setCategory(next === 'RECEIPT' ? 'VEHICLE_SALE' : 'OPERATING_EXPENSE');
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="RECEIPT">Phiếu thu</SelectItem>
                        <SelectItem value="PAYMENT">Phiếu chi</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Phương thức</Label>
                    <Select
                      value={method}
                      onValueChange={(v) => setMethod(v as 'CARD' | 'CASH' | 'BANK_TRANSFER')}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="BANK_TRANSFER">Chuyển khoản</SelectItem>
                        <SelectItem value="CASH">Tiền mặt</SelectItem>
                        <SelectItem value="CARD">Thẻ</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                {txType === 'RECEIPT' && (
                  <div className="grid gap-1.5">
                    <Label>Đối soát công nợ (tùy chọn)</Label>
                    <Select
                      value={linkedDocId}
                      onValueChange={(id) => {
                        setLinkedDocId(id);
                        const found = allReceivables.find((r) => r.documentId === id);
                        if (found) {
                          setAmount(String(found.remainingAmount));
                          setCategory(
                            found.sourceType === 'SALES_ORDER' ? 'VEHICLE_SALE' : 'SERVICE_REPAIR',
                          );
                        }
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Chọn đơn hàng / RO còn công nợ" />
                      </SelectTrigger>
                      <SelectContent>
                        {allReceivables.map((r) => (
                          <SelectItem key={r.documentId} value={r.documentId}>
                            {r.documentCode} — {r.customerName} (Còn: {formatVnd(r.remainingAmount)}
                            )
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <Label>Hạng mục</Label>
                    <Select
                      value={category}
                      onValueChange={(v) => setCategory(v as typeof category)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(FINANCE_CATEGORY_LABELS).map(([k, label]) => (
                          <SelectItem key={k} value={k}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Số tiền (VND) *</Label>
                    <Input
                      type="number"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                    />
                  </div>
                </div>
                <div className="grid gap-1.5">
                  <Label>Mã tham chiếu ngân hàng</Label>
                  <Input value={referenceCode} onChange={(e) => setReferenceCode(e.target.value)} />
                </div>
                <div className="grid gap-1.5">
                  <Label>Ghi chú</Label>
                  <Input value={note} onChange={(e) => setNote(e.target.value)} />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setTxOpen(false)}>
                  Hủy
                </Button>
                <Button
                  onClick={() => recordMut.mutate()}
                  disabled={!amount || Number(amount) <= 0 || recordMut.isPending}
                >
                  {recordMut.isPending && <ErpSubmitSpinner />}
                  {recordMut.isPending ? 'Đang lưu...' : 'Xác nhận lưu phiếu'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        }
      />

      {summaryQuery.isLoading ? (
        <ErpStatGridSkeleton count={4} />
      ) : summaryQuery.data ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <ErpStatCard
            tone="success"
            label="Tổng thu"
            sub="Tất cả phiếu thu"
            icon={<TrendingUp className="size-4" />}
            value={formatVnd(summaryQuery.data.totalReceipts)}
          />
          <ErpStatCard
            tone="danger"
            label="Tổng chi"
            sub="Tất cả phiếu chi"
            icon={<TrendingDown className="size-4" />}
            value={formatVnd(summaryQuery.data.totalPayments)}
          />
          <ErpStatCard
            label="Dòng tiền ròng"
            sub="Tổng thu − Tổng chi"
            icon={<Wallet className="size-4" />}
            value={formatVnd(summaryQuery.data.netCashFlow)}
            tone={summaryQuery.data.netCashFlow >= 0 ? 'primary' : 'danger'}
          />
          <ErpStatCard
            tone="warning"
            label="Công nợ phải thu"
            icon={<Clock className="size-4" />}
            sub={`${allReceivables.length} chứng từ còn nợ`}
            value={formatVnd(summaryQuery.data.totalReceivables)}
          />
        </div>
      ) : null}

      <Tabs className="space-y-4" defaultValue="transactions">
        <TabsList>
          <TabsTrigger className="gap-1.5" value="transactions">
            <ReceiptText className="size-4" />
            Sổ thu chi
            <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-[10px] tabular-nums">
              {allTxs.length}
            </Badge>
          </TabsTrigger>
          <TabsTrigger className="gap-1.5" value="receivables">
            <Clock className="size-4" />
            Công nợ phải thu
            <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-[10px] tabular-nums">
              {allReceivables.length}
            </Badge>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="transactions">
          <Card className="gap-0 overflow-hidden py-0">
            <ErpToolbar countLabel="giao dịch" count={filteredTxs.length}>
              <SearchInput
                value={search}
                className="w-60"
                onChange={setSearch}
                clearLabel="Xóa tìm kiếm"
                onClear={() => setSearch('')}
                placeholder="Tìm mã phiếu, ghi chú, tham chiếu..."
              />
              <ErpFilterPills
                value={typeFilter}
                onChange={setTypeFilter}
                options={[
                  { value: 'ALL', label: 'Tất cả', count: allTxs.length },
                  {
                    value: 'RECEIPT',
                    label: 'Phiếu thu',
                    count: allTxs.filter((t) => t.type === 'RECEIPT').length,
                  },
                  {
                    value: 'PAYMENT',
                    label: 'Phiếu chi',
                    count: allTxs.filter((t) => t.type === 'PAYMENT').length,
                  },
                ]}
              />
            </ErpToolbar>
            <CardContent className="p-0">
              {txQuery.isLoading ? (
                <ErpTableSkeleton cols={7} rows={6} />
              ) : txQuery.isError ? (
                <div className="p-6">
                  <ErrorState
                    retryLabel="Thử lại"
                    onRetry={() => txQuery.refetch()}
                    title="Không tải được sổ thu chi"
                  />
                </div>
              ) : !filteredTxs.length ? (
                <EmptyState
                  title="Chưa có giao dịch thu chi"
                  icon={<ReceiptText className="size-5" />}
                  description="Lập phiếu thu hoặc phiếu chi mới để ghi nhận dòng tiền."
                  action={
                    <Button size="sm" onClick={() => setTxOpen(true)}>
                      <Plus className="size-4" />
                      Lập phiếu thu / chi
                    </Button>
                  }
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/35 hover:bg-muted/35">
                      <TableHead>Mã phiếu</TableHead>
                      <TableHead>Loại</TableHead>
                      <TableHead>Hạng mục</TableHead>
                      <TableHead>Phương thức</TableHead>
                      <TableHead className="text-right">Số tiền</TableHead>
                      <TableHead>Ghi chú</TableHead>
                      <TableHead>Ngày</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredTxs.map((t) => {
                      const isReceipt = t.type === 'RECEIPT';
                      return (
                        <TableRow key={t.id}>
                          <TableCell className="text-muted-foreground font-mono text-xs font-medium">
                            {t.transactionCode}
                          </TableCell>
                          <TableCell>
                            <ErpStatusBadge
                              softDanger={!isReceipt}
                              label={isReceipt ? 'Thu' : 'Chi'}
                              variant={isReceipt ? 'success' : 'destructive'}
                            />
                          </TableCell>
                          <TableCell className="text-xs font-medium">
                            {FINANCE_CATEGORY_LABELS[t.category] ?? t.category}
                          </TableCell>
                          <TableCell className="text-muted-foreground text-xs">
                            {PAYMENT_METHOD_LABELS[t.method] ?? t.method}
                          </TableCell>
                          <TableCell
                            className={`text-right font-semibold tabular-nums ${
                              isReceipt
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-destructive'
                            }`}
                          >
                            {isReceipt ? '+' : '−'}
                            {formatVnd(t.amount)}
                          </TableCell>
                          <TableCell className="text-muted-foreground text-xs">
                            {t.note ?? '—'}
                          </TableCell>
                          <TableCell className="text-muted-foreground text-xs tabular-nums">
                            {formatDate(t.transactionDate, 'vi')}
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

        <TabsContent value="receivables">
          <Card className="gap-0 overflow-hidden py-0">
            <ErpToolbar countLabel="chứng từ còn nợ" count={allReceivables.length}>
              <span className="text-muted-foreground text-xs">
                Nhấn “Thu tiền” để lập phiếu thu và đối soát tự động
              </span>
            </ErpToolbar>
            <CardContent className="p-0">
              {receivablesQuery.isLoading ? (
                <ErpTableSkeleton cols={6} rows={5} />
              ) : !allReceivables.length ? (
                <EmptyState
                  title="Không có công nợ phải thu"
                  icon={<Wallet className="size-5" />}
                  description="Tất cả đơn hàng bán xe và lệnh sửa chữa đã được thanh toán đầy đủ."
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/35 hover:bg-muted/35">
                      <TableHead>Chứng từ</TableHead>
                      <TableHead>Khách hàng</TableHead>
                      <TableHead className="text-right">Tổng tiền</TableHead>
                      <TableHead className="min-w-[140px] text-right">Đã thu / Tiến độ</TableHead>
                      <TableHead className="text-right">Còn nợ</TableHead>
                      <TableHead className="text-right">Thao tác</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {allReceivables.map((r) => (
                      <TableRow key={r.documentId}>
                        <TableCell>
                          <div className="font-mono text-xs font-semibold">{r.documentCode}</div>
                          <div className="text-muted-foreground text-xs">
                            {SOURCE_TYPE_LABELS[r.sourceType] ?? r.sourceType}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="font-medium">{r.customerName}</div>
                          <div className="text-muted-foreground text-xs">{r.customerPhone}</div>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatVnd(r.totalAmount)}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="space-y-1">
                            <div className="text-xs font-medium text-emerald-700 tabular-nums dark:text-emerald-400">
                              {formatVnd(r.paidAmount)}
                            </div>
                            <ErpProgressBar
                              tone="success"
                              max={r.totalAmount}
                              value={r.paidAmount}
                            />
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-semibold text-amber-700 tabular-nums dark:text-amber-400">
                          {formatVnd(r.remainingAmount)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setTxType('RECEIPT');
                              setLinkedDocId(r.documentId);
                              setAmount(String(r.remainingAmount));
                              setCategory(
                                r.sourceType === 'SALES_ORDER' ? 'VEHICLE_SALE' : 'SERVICE_REPAIR',
                              );
                              setTxOpen(true);
                            }}
                          >
                            Thu tiền
                          </Button>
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
