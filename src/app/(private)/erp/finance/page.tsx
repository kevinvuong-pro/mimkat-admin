'use client';

import { toast } from 'sonner';
import { useState } from 'react';
import { Plus, Wallet } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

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
import { PageHeader } from '@/components/ui/page-header';
import { executeRequest } from '@/lib/api/error-handler';
import { recordFinanceTransaction } from '@/services/erp-ops';
import type { PaginatedData } from '@/types/api/api-response';
import { formatVnd, formatDate } from '@/lib/formatting/formatters';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { Card, CardTitle, CardHeader, CardContent } from '@/components/ui/card';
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
  // Record receipt/payment dialog
  const [txOpen, setTxOpen] = useState(false);
  const [linkedDocId, setLinkedDocId] = useState('');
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
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Lập phiếu thu / chi mới</DialogTitle>
              </DialogHeader>
              <div className="grid gap-3 py-2">
                <div className="grid grid-cols-2 gap-3">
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
                        const found = receivablesQuery.data?.items.find((r) => r.documentId === id);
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
                        {receivablesQuery.data?.items.map((r) => (
                          <SelectItem key={r.documentId} value={r.documentId}>
                            {r.documentCode} — {r.customerName} (Còn: {formatVnd(r.remainingAmount)}
                            )
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-3">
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
                  {recordMut.isPending ? 'Đang lưu...' : 'Xác nhận lưu phiếu'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        }
      />

      {summaryQuery.data && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-muted-foreground text-xs font-medium">Tổng thu</CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {formatVnd(summaryQuery.data.totalReceipts)}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-muted-foreground text-xs font-medium">Tổng chi</CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold text-rose-600 dark:text-rose-400">
              {formatVnd(summaryQuery.data.totalPayments)}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-muted-foreground text-xs font-medium">
                Dòng tiền ròng
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold">
              {formatVnd(summaryQuery.data.netCashFlow)}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-muted-foreground text-xs font-medium">
                Công nợ phải thu
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold text-amber-600 dark:text-amber-400">
              {formatVnd(summaryQuery.data.totalReceivables)}
            </CardContent>
          </Card>
        </div>
      )}

      <Tabs className="space-y-4" defaultValue="transactions">
        <TabsList>
          <TabsTrigger value="transactions">Sổ thu chi</TabsTrigger>
          <TabsTrigger value="receivables">Công nợ phải thu</TabsTrigger>
        </TabsList>

        <TabsContent value="transactions">
          <Card>
            <CardContent className="p-0">
              {txQuery.isLoading ? (
                <div className="p-6">
                  <Skeleton className="h-24 w-full" />
                </div>
              ) : txQuery.isError ? (
                <div className="p-6">
                  <ErrorState
                    retryLabel="Thử lại"
                    onRetry={() => txQuery.refetch()}
                    title="Không tải được sổ thu chi"
                  />
                </div>
              ) : !txQuery.data?.items.length ? (
                <EmptyState title="Chưa có giao dịch thu chi" />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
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
                    {txQuery.data.items.map((t) => (
                      <TableRow key={t.id}>
                        <TableCell className="font-mono text-xs">{t.transactionCode}</TableCell>
                        <TableCell>
                          <Badge variant={t.type === 'RECEIPT' ? 'default' : 'destructive'}>
                            {t.type === 'RECEIPT' ? 'Thu' : 'Chi'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs">
                          {FINANCE_CATEGORY_LABELS[t.category] ?? t.category}
                        </TableCell>
                        <TableCell className="text-xs">
                          {PAYMENT_METHOD_LABELS[t.method] ?? t.method}
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {formatVnd(t.amount)}
                        </TableCell>
                        <TableCell className="text-xs">{t.note ?? '—'}</TableCell>
                        <TableCell className="text-xs">
                          {formatDate(t.transactionDate, 'vi')}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="receivables">
          <Card>
            <CardContent className="p-0">
              {receivablesQuery.isLoading ? (
                <div className="p-6">
                  <Skeleton className="h-24 w-full" />
                </div>
              ) : !receivablesQuery.data?.items.length ? (
                <EmptyState title="Không có công nợ phải thu" />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Chứng từ</TableHead>
                      <TableHead>Khách hàng</TableHead>
                      <TableHead className="text-right">Tổng tiền</TableHead>
                      <TableHead className="text-right">Đã thu</TableHead>
                      <TableHead className="text-right">Còn nợ</TableHead>
                      <TableHead className="text-right">Thao tác</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {receivablesQuery.data.items.map((r) => (
                      <TableRow key={r.documentId}>
                        <TableCell>
                          <div className="font-mono text-xs font-medium">{r.documentCode}</div>
                          <div className="text-muted-foreground text-xs">
                            {SOURCE_TYPE_LABELS[r.sourceType] ?? r.sourceType}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="font-medium">{r.customerName}</div>
                          <div className="text-muted-foreground text-xs">{r.customerPhone}</div>
                        </TableCell>
                        <TableCell className="text-right">{formatVnd(r.totalAmount)}</TableCell>
                        <TableCell className="text-right">{formatVnd(r.paidAmount)}</TableCell>
                        <TableCell className="text-right font-semibold text-amber-600 dark:text-amber-400">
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
