'use client';

import { toast } from 'sonner';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Car, Plus, Power, Pencil, Wrench, Warehouse, CheckCircle2 } from 'lucide-react';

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
import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { SearchInput } from '@/components/ui/search-input';
import type { ErpWarehouse, WarehouseType } from '@/types/api/erp';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { listWarehouses, createWarehouse, updateWarehouse } from '@/services/erp';

const WAREHOUSE_TYPE_LABELS: Record<string, string> = {
  VEHICLE: 'Kho xe',
  MIXED: 'Kho hỗn hợp',
  SPARE_PARTS: 'Kho phụ tùng',
};

const WAREHOUSE_TYPE_VARIANT: Record<string, 'info' | 'warning' | 'secondary'> = {
  VEHICLE: 'info',
  MIXED: 'secondary',
  SPARE_PARTS: 'warning',
};

export default function ErpWarehousesPage() {
  const queryClient = useQueryClient();

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [address, setAddress] = useState('');
  const [capacity, setCapacity] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [type, setType] = useState<WarehouseType>('VEHICLE');
  const [editing, setEditing] = useState<null | ErpWarehouse>(null);

  const query = useQuery({
    queryKey: ['erp', 'warehouses'],
    queryFn: () => listWarehouses({ page: 1, limit: 50 }),
  });

  const toggleActiveMut = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Cập nhật thất bại'),
    mutationFn: (w: ErpWarehouse) => updateWarehouse(w.id, { isActive: !w.isActive }),
    onSuccess: (_, w) => {
      toast.success(w.isActive ? 'Đã ngừng hoạt động kho' : 'Đã kích hoạt lại kho');
      queryClient.invalidateQueries({ queryKey: ['erp', 'warehouses'] });
    },
  });

  const resetForm = () => {
    setEditing(null);
    setCode('');
    setName('');
    setType('VEHICLE');
    setAddress('');
    setCapacity('');
  };

  const openEdit = (w: ErpWarehouse) => {
    setEditing(w);
    setCode(w.code);
    setName(w.name);
    setType(w.type);
    setAddress(w.address ?? '');
    setCapacity(w.capacity !== null ? String(w.capacity) : '');
    setOpen(true);
  };

  const saveMut = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Lỗi lưu kho'),
    mutationFn: () =>
      editing
        ? updateWarehouse(editing.id, {
            name,
            address: address || undefined,
            capacity: capacity ? Number(capacity) : undefined,
          })
        : createWarehouse({
            code,
            name,
            type,
            address: address || undefined,
            capacity: capacity ? Number(capacity) : undefined,
          }),
    onSuccess: () => {
      toast.success(editing ? 'Đã cập nhật kho bãi' : 'Đã thêm kho bãi mới');
      setOpen(false);
      resetForm();
      queryClient.invalidateQueries({ queryKey: ['erp', 'warehouses'] });
    },
  });

  const allWarehouses = query.data?.items ?? [];
  const activeCount = allWarehouses.filter((w) => w.isActive).length;
  const vehicleWhCount = allWarehouses.filter((w) => w.type === 'VEHICLE').length;
  const partsWhCount = allWarehouses.filter((w) => w.type === 'SPARE_PARTS').length;
  const qSearch = search.trim().toLowerCase();
  const filteredWarehouses = allWarehouses.filter((w) => {
    const matchType = typeFilter === 'ALL' || w.type === typeFilter;
    const matchText =
      !qSearch || w.code.toLowerCase().includes(qSearch) || w.name.toLowerCase().includes(qSearch);
    return matchType && matchText;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kho bãi"
        icon={<Warehouse className="size-5" />}
        description="Danh sách kho trưng bày showroom, kho bãi xe và kho phụ tùng dịch vụ."
        actions={
          <Dialog
            open={open}
            onOpenChange={(next) => {
              setOpen(next);
              if (!next) resetForm();
            }}
          >
            <DialogTrigger asChild>
              <Button size="sm" onClick={resetForm}>
                <Plus className="size-4" />
                Thêm kho
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>
                  {editing ? `Sửa kho ${editing.code}` : 'Thêm kho bãi mới'}
                </DialogTitle>
                <DialogDescription>
                  Khai báo vị trí lưu trữ xe vật lý hoặc phụ tùng.
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-3 py-2">
                {!editing && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="grid gap-1.5">
                      <Label>Mã kho *</Label>
                      <Input
                        value={code}
                        className="font-mono"
                        placeholder="VD: KHO-GIAO-XE"
                        onChange={(e) => setCode(e.target.value)}
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label>Loại kho</Label>
                      <Select value={type} onValueChange={(v) => setType(v as WarehouseType)}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="VEHICLE">Kho xe</SelectItem>
                          <SelectItem value="SPARE_PARTS">Kho phụ tùng</SelectItem>
                          <SelectItem value="MIXED">Kho hỗn hợp</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                )}
                <div className="grid gap-1.5">
                  <Label>Tên kho *</Label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <Label>Sức chứa</Label>
                    <Input
                      type="number"
                      value={capacity}
                      onChange={(e) => setCapacity(e.target.value)}
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Địa chỉ / Vị trí</Label>
                    <Input value={address} onChange={(e) => setAddress(e.target.value)} />
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>
                  Hủy
                </Button>
                <Button
                  onClick={() => saveMut.mutate()}
                  disabled={(!editing && !code.trim()) || !name.trim() || saveMut.isPending}
                >
                  {saveMut.isPending && <ErpSubmitSpinner />}
                  {saveMut.isPending ? 'Đang lưu...' : 'Lưu kho'}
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
          label="Tổng số kho"
          value={allWarehouses.length}
          icon={<Warehouse className="size-4" />}
        />
        <ErpStatCard
          tone="success"
          value={activeCount}
          label="Đang hoạt động"
          icon={<CheckCircle2 className="size-4" />}
        />
        <ErpStatCard
          tone="info"
          label="Kho xe"
          value={vehicleWhCount}
          icon={<Car className="size-4" />}
        />
        <ErpStatCard
          tone="warning"
          label="Kho phụ tùng"
          value={partsWhCount}
          icon={<Wrench className="size-4" />}
        />
      </div>

      <Card className="gap-0 overflow-hidden py-0">
        <ErpToolbar countLabel="kho" count={filteredWarehouses.length}>
          <SearchInput
            value={search}
            className="w-60"
            onChange={setSearch}
            clearLabel="Xóa tìm kiếm"
            onClear={() => setSearch('')}
            placeholder="Tìm mã kho, tên kho..."
          />
          <ErpFilterPills
            value={typeFilter}
            onChange={setTypeFilter}
            options={[
              { value: 'ALL', label: 'Tất cả', count: allWarehouses.length },
              { label: 'Kho xe', value: 'VEHICLE', count: vehicleWhCount },
              { label: 'Phụ tùng', count: partsWhCount, value: 'SPARE_PARTS' },
            ]}
          />
        </ErpToolbar>
        <CardContent className="p-0">
          {query.isLoading ? (
            <ErpTableSkeleton cols={7} rows={5} />
          ) : query.isError ? (
            <div className="p-6">
              <ErrorState
                retryLabel="Thử lại"
                onRetry={() => query.refetch()}
                title="Không tải được danh sách kho bãi"
              />
            </div>
          ) : !filteredWarehouses.length ? (
            <EmptyState
              title="Chưa có kho bãi nào"
              icon={<Warehouse className="size-5" />}
              description="Thêm kho trưng bày, bãi xe hoặc kho phụ tùng mới."
              action={
                <Button
                  size="sm"
                  onClick={() => {
                    resetForm();
                    setOpen(true);
                  }}
                >
                  <Plus className="size-4" />
                  Thêm kho
                </Button>
              }
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/35 hover:bg-muted/35">
                  <TableHead>Mã kho</TableHead>
                  <TableHead>Tên kho</TableHead>
                  <TableHead>Loại kho</TableHead>
                  <TableHead>Thủ kho / Quản lý</TableHead>
                  <TableHead className="text-right">Sức chứa</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredWarehouses.map((w) => (
                  <TableRow key={w.id} className={!w.isActive ? 'opacity-60' : undefined}>
                    <TableCell className="text-muted-foreground font-mono text-xs">
                      {w.code}
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">{w.name}</div>
                      {w.address && (
                        <div className="text-muted-foreground text-xs">{w.address}</div>
                      )}
                    </TableCell>
                    <TableCell>
                      <ErpStatusBadge
                        dot={false}
                        label={WAREHOUSE_TYPE_LABELS[w.type] ?? w.type}
                        variant={WAREHOUSE_TYPE_VARIANT[w.type] ?? 'secondary'}
                      />
                    </TableCell>
                    <TableCell className="text-sm">{w.manager?.fullName ?? '—'}</TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {w.capacity !== null ? w.capacity.toLocaleString('vi-VN') : '—'}
                    </TableCell>
                    <TableCell>
                      <ErpStatusBadge
                        label={w.isActive ? 'Hoạt động' : 'Đã ngừng'}
                        variant={w.isActive ? 'success' : 'secondary'}
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button size="sm" variant="ghost" onClick={() => openEdit(w)}>
                          <Pencil className="size-3.5" />
                          Sửa
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => toggleActiveMut.mutate(w)}
                          className={
                            w.isActive
                              ? 'text-destructive hover:text-destructive'
                              : 'text-emerald-600 hover:text-emerald-700'
                          }
                        >
                          <Power className="size-3.5" />
                          {w.isActive ? 'Ngừng' : 'Mở lại'}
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
