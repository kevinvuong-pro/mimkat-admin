'use client';

import { toast } from 'sonner';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Power, Truck, Pencil, Wrench, CheckCircle2 } from 'lucide-react';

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
import type { ErpSupplier, SupplierType } from '@/types/api/erp';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { listSuppliers, createSupplier, updateSupplier } from '@/services/erp';

const SUPPLIER_TYPE_LABELS: Record<string, string> = {
  OTHER: 'Khác',
  SPARE_PARTS: 'Phụ tùng & vật tư',
  VEHICLE_DISTRIBUTOR: 'Nhà phân phối xe',
  SERVICE_SUBCONTRACTOR: 'Đối tác dịch vụ',
};

const SUPPLIER_TYPE_VARIANT: Record<string, 'info' | 'outline' | 'warning' | 'secondary'> = {
  OTHER: 'secondary',
  SPARE_PARTS: 'warning',
  VEHICLE_DISTRIBUTOR: 'info',
  SERVICE_SUBCONTRACTOR: 'outline',
};

export default function ErpSuppliersPage() {
  const queryClient = useQueryClient();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [address, setAddress] = useState('');
  const [taxCode, setTaxCode] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [contactPerson, setContactPerson] = useState('');
  const [paymentTermsDays, setPaymentTermsDays] = useState('30');
  const [editing, setEditing] = useState<null | ErpSupplier>(null);
  const [type, setType] = useState<SupplierType>('VEHICLE_DISTRIBUTOR');

  const query = useQuery({
    queryKey: ['erp', 'suppliers', search],
    queryFn: () => listSuppliers({ page: 1, limit: 50, search: search || undefined }),
  });

  const toggleActiveMut = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Cập nhật thất bại'),
    mutationFn: (s: ErpSupplier) => updateSupplier(s.id, { isActive: !s.isActive }),
    onSuccess: (_, s) => {
      toast.success(s.isActive ? 'Đã ngừng hoạt động NCC' : 'Đã kích hoạt lại NCC');
      queryClient.invalidateQueries({ queryKey: ['erp', 'suppliers'] });
    },
  });

  const resetForm = () => {
    setEditing(null);
    setName('');
    setType('VEHICLE_DISTRIBUTOR');
    setContactPerson('');
    setPhone('');
    setTaxCode('');
    setAddress('');
    setPaymentTermsDays('30');
  };

  const openEdit = (s: ErpSupplier) => {
    setEditing(s);
    setName(s.name);
    setType(s.type);
    setContactPerson(s.contactPerson ?? '');
    setPhone(s.phone ?? '');
    setTaxCode(s.taxCode ?? '');
    setAddress(s.address ?? '');
    setPaymentTermsDays(String(s.paymentTermsDays));
    setOpen(true);
  };

  const saveMut = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Lỗi lưu nhà cung cấp'),
    mutationFn: () =>
      editing
        ? updateSupplier(editing.id, {
            name,
            phone: phone || undefined,
            address: address || undefined,
            taxCode: taxCode || undefined,
            contactPerson: contactPerson || undefined,
            paymentTermsDays: Number(paymentTermsDays) || 30,
          })
        : createSupplier({
            name,
            type,
            phone: phone || undefined,
            address: address || undefined,
            taxCode: taxCode || undefined,
            contactPerson: contactPerson || undefined,
            paymentTermsDays: Number(paymentTermsDays) || 30,
          }),
    onSuccess: () => {
      toast.success(editing ? 'Đã cập nhật nhà cung cấp' : 'Đã thêm nhà cung cấp mới');
      setOpen(false);
      resetForm();
      queryClient.invalidateQueries({ queryKey: ['erp', 'suppliers'] });
    },
  });

  const allSuppliers = query.data?.items ?? [];
  const activeCount = allSuppliers.filter((s) => s.isActive).length;
  const vehicleDistCount = allSuppliers.filter((s) => s.type === 'VEHICLE_DISTRIBUTOR').length;
  const partsSupCount = allSuppliers.filter((s) => s.type === 'SPARE_PARTS').length;
  const filteredSuppliers =
    typeFilter === 'ALL' ? allSuppliers : allSuppliers.filter((s) => s.type === typeFilter);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Nhà cung cấp"
        icon={<Truck className="size-5" />}
        description="Quản lý hãng phân phối xe, nhà cung cấp phụ tùng và đối tác dịch vụ."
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
                Thêm NCC
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>
                  {editing ? `Sửa NCC ${editing.supplierCode}` : 'Thêm nhà cung cấp mới'}
                </DialogTitle>
                <DialogDescription>
                  Lưu thông tin đối tác và điều khoản công nợ mua hàng.
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-3 py-2">
                <div className="grid gap-1.5">
                  <Label>Tên nhà cung cấp *</Label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {!editing && (
                    <div className="grid gap-1.5">
                      <Label>Loại hình</Label>
                      <Select value={type} onValueChange={(v) => setType(v as SupplierType)}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(SUPPLIER_TYPE_LABELS).map(([k, label]) => (
                            <SelectItem key={k} value={k}>
                              {label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  <div className="grid gap-1.5">
                    <Label>Số ngày công nợ</Label>
                    <Input
                      type="number"
                      value={paymentTermsDays}
                      onChange={(e) => setPaymentTermsDays(e.target.value)}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <Label>Người liên hệ</Label>
                    <Input
                      value={contactPerson}
                      onChange={(e) => setContactPerson(e.target.value)}
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Số điện thoại</Label>
                    <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
                  </div>
                </div>
                <div className="grid gap-1.5">
                  <Label>Mã số thuế</Label>
                  <Input
                    value={taxCode}
                    className="font-mono"
                    onChange={(e) => setTaxCode(e.target.value)}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label>Địa chỉ</Label>
                  <Input value={address} onChange={(e) => setAddress(e.target.value)} />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>
                  Hủy
                </Button>
                <Button
                  onClick={() => saveMut.mutate()}
                  disabled={!name.trim() || saveMut.isPending}
                >
                  {saveMut.isPending && <ErpSubmitSpinner />}
                  {saveMut.isPending ? 'Đang lưu...' : 'Lưu NCC'}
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
          label="Tổng nhà cung cấp"
          icon={<Truck className="size-4" />}
          value={query.data?.meta?.total ?? allSuppliers.length}
        />
        <ErpStatCard
          tone="success"
          value={activeCount}
          label="Đang hoạt động"
          icon={<CheckCircle2 className="size-4" />}
        />
        <ErpStatCard
          tone="info"
          label="Nhà phân phối xe"
          value={vehicleDistCount}
          icon={<Truck className="size-4" />}
        />
        <ErpStatCard
          tone="warning"
          label="NCC phụ tùng"
          value={partsSupCount}
          icon={<Wrench className="size-4" />}
        />
      </div>

      <Card className="gap-0 overflow-hidden py-0">
        <ErpToolbar countLabel="NCC" count={filteredSuppliers.length}>
          <SearchInput
            value={search}
            className="w-60"
            onChange={setSearch}
            clearLabel="Xóa tìm kiếm"
            onClear={() => setSearch('')}
            placeholder="Tìm nhà cung cấp, MST..."
          />
          <ErpFilterPills
            value={typeFilter}
            onChange={setTypeFilter}
            options={[
              { value: 'ALL', label: 'Tất cả', count: allSuppliers.length },
              { label: 'Phân phối xe', count: vehicleDistCount, value: 'VEHICLE_DISTRIBUTOR' },
              { label: 'Phụ tùng', count: partsSupCount, value: 'SPARE_PARTS' },
            ]}
          />
        </ErpToolbar>
        <CardContent className="p-0">
          {query.isLoading ? (
            <ErpTableSkeleton cols={8} rows={6} />
          ) : query.isError ? (
            <div className="p-6">
              <ErrorState
                retryLabel="Thử lại"
                onRetry={() => query.refetch()}
                title="Không tải được danh sách nhà cung cấp"
              />
            </div>
          ) : !filteredSuppliers.length ? (
            <EmptyState
              title="Chưa có nhà cung cấp nào"
              icon={<Truck className="size-5" />}
              description="Thêm đối tác phân phối xe hoặc cung cấp phụ tùng để tạo đơn mua hàng."
              action={
                <Button
                  size="sm"
                  onClick={() => {
                    resetForm();
                    setOpen(true);
                  }}
                >
                  <Plus className="size-4" />
                  Thêm NCC
                </Button>
              }
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/35 hover:bg-muted/35">
                  <TableHead>Mã NCC</TableHead>
                  <TableHead>Tên nhà cung cấp</TableHead>
                  <TableHead>Loại hình</TableHead>
                  <TableHead>Người liên hệ</TableHead>
                  <TableHead>MST</TableHead>
                  <TableHead className="text-right">Công nợ</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredSuppliers.map((s) => (
                  <TableRow key={s.id} className={!s.isActive ? 'opacity-60' : undefined}>
                    <TableCell className="text-muted-foreground font-mono text-xs">
                      {s.supplierCode}
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">{s.name}</div>
                      {s.address && (
                        <div className="text-muted-foreground text-xs">{s.address}</div>
                      )}
                    </TableCell>
                    <TableCell>
                      <ErpStatusBadge
                        dot={false}
                        label={SUPPLIER_TYPE_LABELS[s.type] ?? s.type}
                        variant={SUPPLIER_TYPE_VARIANT[s.type] ?? 'outline'}
                      />
                    </TableCell>
                    <TableCell className="text-xs">
                      <div className="font-medium">{s.contactPerson ?? '—'}</div>
                      <div className="text-muted-foreground">{s.phone ?? '—'}</div>
                    </TableCell>
                    <TableCell className="text-muted-foreground font-mono text-xs">
                      {s.taxCode ?? '—'}
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {s.paymentTermsDays} ngày
                    </TableCell>
                    <TableCell>
                      <ErpStatusBadge
                        label={s.isActive ? 'Hoạt động' : 'Đã ngừng'}
                        variant={s.isActive ? 'success' : 'secondary'}
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button size="sm" variant="ghost" onClick={() => openEdit(s)}>
                          <Pencil className="size-3.5" />
                          Sửa
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => toggleActiveMut.mutate(s)}
                          className={
                            s.isActive
                              ? 'text-destructive hover:text-destructive'
                              : 'text-emerald-600 hover:text-emerald-700'
                          }
                        >
                          <Power className="size-3.5" />
                          {s.isActive ? 'Ngừng' : 'Mở lại'}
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
