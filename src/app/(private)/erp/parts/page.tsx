'use client';

import { toast } from 'sonner';
import { useState } from 'react';
import { Plus, Wrench, AlertTriangle } from 'lucide-react';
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
import { listWarehouses } from '@/services/erp';
import { apiClient } from '@/lib/api/api-client';
import { Skeleton } from '@/components/ui/skeleton';
import { formatVnd } from '@/lib/formatting/formatters';
import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { executeRequest } from '@/lib/api/error-handler';
import { SearchInput } from '@/components/ui/search-input';
import type { PaginatedData } from '@/types/api/api-response';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { issuePartStock, createSparePart, receivePartStock } from '@/services/erp-ops';

interface SparePartItem {
  id: string;
  sku: string;
  name: string;
  unit: string;
  costPrice: number;
  unitPrice: number;
  totalStock: number;
  isLowStock: boolean;
  minStockLevel: number;
  category: null | { name: string };
}

export default function ErpPartsPage() {
  const queryClient = useQueryClient();

  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [unit, setUnit] = useState('Cái');
  const [search, setSearch] = useState('');
  const [minStock, setMinStock] = useState('5');
  const [quantity, setQuantity] = useState('1');
  const [costPrice, setCostPrice] = useState('');
  const [unitPrice, setUnitPrice] = useState('');
  // Create Part modal
  const [partOpen, setPartOpen] = useState(false);
  const [warehouseId, setWarehouseId] = useState('');
  // Stock movement modal
  const [movePart, setMovePart] = useState<null | SparePartItem>(null);
  const [moveMode, setMoveMode] = useState<'ISSUE' | 'RECEIPT'>('RECEIPT');

  const query = useQuery({
    queryKey: ['erp', 'parts', search],
    queryFn: () =>
      executeRequest<PaginatedData<SparePartItem>>(() =>
        apiClient.get('/erp/parts', {
          params: { page: 1, limit: 50, search: search || undefined },
        }),
      ),
  });
  const warehousesQuery = useQuery({
    enabled: Boolean(movePart),
    queryKey: ['erp', 'warehouses', 'parts'],
    queryFn: () => listWarehouses({ page: 1, limit: 50, type: 'SPARE_PARTS' }),
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['erp', 'parts'] });

  const createMut = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Lỗi thêm phụ tùng'),
    mutationFn: () =>
      createSparePart({
        sku,
        name,
        unit,
        costPrice: Number(costPrice),
        unitPrice: Number(unitPrice),
        minStockLevel: Number(minStock) || 5,
      }),
    onSuccess: () => {
      toast.success('Đã thêm phụ tùng mới');
      setPartOpen(false);
      setSku('');
      setName('');
      setCostPrice('');
      setUnitPrice('');
      refresh();
    },
  });

  const moveMut = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Lỗi giao dịch kho'),
    mutationFn: () =>
      moveMode === 'RECEIPT'
        ? receivePartStock({
            warehouseId,
            partId: movePart!.id,
            note: note || undefined,
            quantity: Number(quantity),
          })
        : issuePartStock({
            warehouseId,
            partId: movePart!.id,
            note: note || undefined,
            quantity: Number(quantity),
          }),
    onSuccess: () => {
      toast.success(moveMode === 'RECEIPT' ? 'Đã nhập kho phụ tùng' : 'Đã xuất kho phụ tùng');
      setMovePart(null);
      setQuantity('1');
      setNote('');
      refresh();
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kho phụ tùng"
        icon={<Wrench className="size-5" />}
        description="Quản lý danh mục phụ tùng, nhập/xuất kho chống âm và cảnh báo dưới định mức."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={search}
              className="w-56"
              onChange={setSearch}
              clearLabel="Xóa tìm kiếm"
              onClear={() => setSearch('')}
              placeholder="Tìm SKU, tên phụ tùng..."
            />
            <Dialog open={partOpen} onOpenChange={setPartOpen}>
              <DialogTrigger asChild>
                <Button size="sm">
                  <Plus className="size-4" />
                  Thêm phụ tùng
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Thêm mã phụ tùng mới</DialogTitle>
                </DialogHeader>
                <div className="grid gap-3 py-2">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="grid gap-1.5">
                      <Label>SKU *</Label>
                      <Input value={sku} onChange={(e) => setSku(e.target.value)} />
                    </div>
                    <div className="grid gap-1.5">
                      <Label>Đơn vị</Label>
                      <Input value={unit} onChange={(e) => setUnit(e.target.value)} />
                    </div>
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Tên phụ tùng *</Label>
                    <Input value={name} onChange={(e) => setName(e.target.value)} />
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="grid gap-1.5">
                      <Label>Giá vốn *</Label>
                      <Input
                        type="number"
                        value={costPrice}
                        onChange={(e) => setCostPrice(e.target.value)}
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label>Giá bán *</Label>
                      <Input
                        type="number"
                        value={unitPrice}
                        onChange={(e) => setUnitPrice(e.target.value)}
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label>Định mức min</Label>
                      <Input
                        type="number"
                        value={minStock}
                        onChange={(e) => setMinStock(e.target.value)}
                      />
                    </div>
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setPartOpen(false)}>
                    Hủy
                  </Button>
                  <Button
                    onClick={() => createMut.mutate()}
                    disabled={
                      !sku.trim() || !name.trim() || !costPrice || !unitPrice || createMut.isPending
                    }
                  >
                    Lưu phụ tùng
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        }
      />

      <Dialog open={Boolean(movePart)} onOpenChange={(o) => !o && setMovePart(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {moveMode === 'RECEIPT' ? 'Nhập kho' : 'Xuất kho'} — {movePart?.sku}
            </DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div className="grid gap-1.5">
              <Label>Kho phụ tùng *</Label>
              <Select value={warehouseId} onValueChange={setWarehouseId}>
                <SelectTrigger>
                  <SelectValue placeholder="Chọn kho" />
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
            <div className="grid gap-1.5">
              <Label>Số lượng *</Label>
              <Input type="number" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label>Ghi chú</Label>
              <Input value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMovePart(null)}>
              Hủy
            </Button>
            <Button
              onClick={() => moveMut.mutate()}
              disabled={!warehouseId || !quantity || moveMut.isPending}
            >
              Xác nhận
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Card>
        <CardContent className="p-0">
          {query.isLoading ? (
            <div className="p-6">
              <Skeleton className="h-24 w-full" />
            </div>
          ) : query.isError ? (
            <div className="p-6">
              <ErrorState
                retryLabel="Thử lại"
                onRetry={() => query.refetch()}
                title="Không tải được kho phụ tùng"
              />
            </div>
          ) : !query.data?.items.length ? (
            <EmptyState title="Chưa có phụ tùng nào" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>SKU</TableHead>
                  <TableHead>Tên phụ tùng</TableHead>
                  <TableHead>Nhóm</TableHead>
                  <TableHead className="text-right">Giá bán</TableHead>
                  <TableHead className="text-right">Tồn kho</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {query.data.items.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-mono text-xs">{p.sku}</TableCell>
                    <TableCell className="font-medium">{p.name}</TableCell>
                    <TableCell>{p.category?.name ?? '—'}</TableCell>
                    <TableCell className="text-right">{formatVnd(p.unitPrice)}</TableCell>
                    <TableCell className="text-right font-semibold">
                      {p.totalStock} {p.unit}
                    </TableCell>
                    <TableCell>
                      {p.isLowStock ? (
                        <Badge className="gap-1" variant="destructive">
                          <AlertTriangle className="size-3" />
                          Sắp hết
                        </Badge>
                      ) : (
                        <Badge variant="secondary">Ổn định</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setMoveMode('RECEIPT');
                            setMovePart(p);
                          }}
                        >
                          Nhập
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setMoveMode('ISSUE');
                            setMovePart(p);
                          }}
                        >
                          Xuất
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
