'use client';

import { toast } from 'sonner';
import { useState } from 'react';
import { Plus, Power, Pencil, Warehouse } from 'lucide-react';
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
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import type { ErpWarehouse, WarehouseType } from '@/types/api/erp';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { listWarehouses, createWarehouse, updateWarehouse } from '@/services/erp';

const WAREHOUSE_TYPE_LABELS: Record<string, string> = {
  VEHICLE: 'Kho xe',
  MIXED: 'Kho hỗn hợp',
  SPARE_PARTS: 'Kho phụ tùng',
};

export default function ErpWarehousesPage() {
  const queryClient = useQueryClient();

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [open, setOpen] = useState(false);
  const [address, setAddress] = useState('');
  const [capacity, setCapacity] = useState('');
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
            <DialogContent>
              <DialogHeader>
                <DialogTitle>
                  {editing ? `Sửa kho ${editing.code}` : 'Thêm kho bãi mới'}
                </DialogTitle>
              </DialogHeader>
              <div className="grid gap-3 py-2">
                {!editing && (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="grid gap-1.5">
                      <Label>Mã kho *</Label>
                      <Input
                        value={code}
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
                <div className="grid grid-cols-2 gap-3">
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
                  {saveMut.isPending ? 'Đang lưu...' : 'Lưu kho'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        }
      />

      <Card>
        <CardContent className="p-0">
          {query.isLoading ? (
            <div className="space-y-2 p-6">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
            </div>
          ) : query.isError ? (
            <div className="p-6">
              <ErrorState
                retryLabel="Thử lại"
                onRetry={() => query.refetch()}
                title="Không tải được danh sách kho bãi"
              />
            </div>
          ) : !query.data?.items.length ? (
            <EmptyState title="Chưa có kho bãi nào" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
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
                {query.data.items.map((w) => (
                  <TableRow key={w.id} className={!w.isActive ? 'opacity-60' : undefined}>
                    <TableCell className="font-mono text-xs">{w.code}</TableCell>
                    <TableCell>
                      <div className="font-medium">{w.name}</div>
                      {w.address && (
                        <div className="text-muted-foreground text-xs">{w.address}</div>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{WAREHOUSE_TYPE_LABELS[w.type] ?? w.type}</Badge>
                    </TableCell>
                    <TableCell>{w.manager?.fullName ?? '—'}</TableCell>
                    <TableCell className="text-right">{w.capacity ?? '—'}</TableCell>
                    <TableCell>
                      <Badge variant={w.isActive ? 'default' : 'secondary'}>
                        {w.isActive ? 'Hoạt động' : 'Đã ngừng'}
                      </Badge>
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
                          className={w.isActive ? 'text-destructive' : 'text-emerald-600'}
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
