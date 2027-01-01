'use client';

import { toast } from 'sonner';
import { useState } from 'react';
import { Plus, Power, Users, Pencil } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import {
  listCustomers,
  createCustomer,
  updateCustomer,
  listCustomerSegments,
} from '@/services/erp';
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
import { hasPermission } from '@/lib/auth/permissions';
import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { SearchInput } from '@/components/ui/search-input';
import type { ErpCustomer, CustomerType } from '@/types/api/erp';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';

export default function ErpCustomersPage() {
  const queryClient = useQueryClient();

  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [taxCode, setTaxCode] = useState('');
  const [fullName, setFullName] = useState('');
  const [province, setProvince] = useState('');
  const [segmentId, setSegmentId] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [type, setType] = useState<CustomerType>('INDIVIDUAL');
  const [editing, setEditing] = useState<null | ErpCustomer>(null);

  const segmentsQuery = useQuery({
    queryKey: ['erp', 'customers', 'segments'],
    queryFn: () => listCustomerSegments(),
  });
  const customersQuery = useQuery({
    queryKey: ['erp', 'customers', search],
    queryFn: () => listCustomers({ page: 1, limit: 50, search: search || undefined }),
  });

  const toggleActiveMut = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Cập nhật thất bại'),
    mutationFn: (c: ErpCustomer) => updateCustomer(c.id, { isActive: !c.isActive }),
    onSuccess: (_, c) => {
      toast.success(c.isActive ? 'Đã ngừng hoạt động khách hàng' : 'Đã kích hoạt lại khách hàng');
      queryClient.invalidateQueries({ queryKey: ['erp', 'customers'] });
    },
  });

  const permissions = useCurrentUserStore((s) => s.currentUser?.permissions) ?? [];
  const canCreate = hasPermission(permissions, 'erp_customers', 'create');
  const canUpdate = hasPermission(permissions, 'erp_customers', 'update');

  const resetForm = () => {
    setEditing(null);
    setType('INDIVIDUAL');
    setFullName('');
    setCompanyName('');
    setPhone('');
    setEmail('');
    setTaxCode('');
    setProvince('');
    setSegmentId('');
  };

  const openEdit = (c: ErpCustomer) => {
    setEditing(c);
    setType(c.type);
    setFullName(c.fullName);
    setCompanyName(c.companyName ?? '');
    setPhone(c.phone);
    setEmail(c.email ?? '');
    setTaxCode(c.taxCode ?? '');
    setProvince(c.province ?? '');
    setSegmentId(c.segmentId ?? '');
    setOpen(true);
  };

  const saveMutation = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Không thể lưu khách hàng'),
    mutationFn: () =>
      editing
        ? updateCustomer(editing.id, {
            phone,
            fullName,
            email: email || undefined,
            segmentId: segmentId || null,
            province: province || undefined,
          })
        : createCustomer({
            type,
            phone,
            fullName,
            email: email || undefined,
            taxCode: taxCode || undefined,
            province: province || undefined,
            segmentId: segmentId || undefined,
            companyName: companyName || undefined,
          }),
    onSuccess: () => {
      toast.success(editing ? 'Đã cập nhật khách hàng' : 'Đã thêm khách hàng mới');
      setOpen(false);
      resetForm();
      queryClient.invalidateQueries({ queryKey: ['erp', 'customers'] });
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Khách hàng"
        icon={<Users className="size-5" />}
        description="Quản lý hồ sơ khách hàng cá nhân, doanh nghiệp và phân khúc khách hàng."
        actions={
          <div className="flex items-center gap-2">
            <SearchInput
              value={search}
              className="w-60"
              onChange={setSearch}
              clearLabel="Xóa tìm kiếm"
              onClear={() => setSearch('')}
              placeholder="Tìm tên, SĐT, mã KH..."
            />
            {(canCreate || editing) && (
              <Dialog
                open={open}
                onOpenChange={(next) => {
                  setOpen(next);
                  if (!next) resetForm();
                }}
              >
                {canCreate && (
                  <DialogTrigger asChild>
                    <Button size="sm" onClick={resetForm}>
                      <Plus className="size-4" />
                      Thêm khách hàng
                    </Button>
                  </DialogTrigger>
                )}
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>
                      {editing ? `Sửa khách hàng ${editing.customerCode}` : 'Thêm khách hàng mới'}
                    </DialogTitle>
                  </DialogHeader>
                  <div className="grid gap-3 py-2">
                    {!editing && (
                      <div className="grid gap-1.5">
                        <Label>Loại khách hàng</Label>
                        <Select value={type} onValueChange={(v) => setType(v as CustomerType)}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="INDIVIDUAL">Cá nhân</SelectItem>
                            <SelectItem value="CORPORATE">Doanh nghiệp</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                    <div className="grid gap-1.5">
                      <Label>Họ tên liên hệ *</Label>
                      <Input value={fullName} onChange={(e) => setFullName(e.target.value)} />
                    </div>
                    {!editing && type === 'CORPORATE' && (
                      <div className="grid gap-1.5">
                        <Label>Tên công ty</Label>
                        <Input
                          value={companyName}
                          onChange={(e) => setCompanyName(e.target.value)}
                        />
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-3">
                      <div className="grid gap-1.5">
                        <Label>Số điện thoại *</Label>
                        <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
                      </div>
                      <div className="grid gap-1.5">
                        <Label>Email</Label>
                        <Input value={email} onChange={(e) => setEmail(e.target.value)} />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="grid gap-1.5">
                        <Label>Tỉnh / Thành phố</Label>
                        <Input value={province} onChange={(e) => setProvince(e.target.value)} />
                      </div>
                      <div className="grid gap-1.5">
                        <Label>Phân khúc</Label>
                        <Select value={segmentId} onValueChange={setSegmentId}>
                          <SelectTrigger>
                            <SelectValue placeholder="Chọn phân khúc" />
                          </SelectTrigger>
                          <SelectContent>
                            {segmentsQuery.data?.map((s) => (
                              <SelectItem key={s.id} value={s.id}>
                                {s.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    {!editing && type === 'CORPORATE' && (
                      <div className="grid gap-1.5">
                        <Label>Mã số thuế</Label>
                        <Input value={taxCode} onChange={(e) => setTaxCode(e.target.value)} />
                      </div>
                    )}
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setOpen(false)}>
                      Hủy
                    </Button>
                    <Button
                      onClick={() => saveMutation.mutate()}
                      disabled={!fullName.trim() || !phone.trim() || saveMutation.isPending}
                    >
                      {saveMutation.isPending ? 'Đang lưu...' : 'Lưu khách hàng'}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            )}
          </div>
        }
      />

      <Card>
        <CardContent className="p-0">
          {customersQuery.isLoading ? (
            <div className="space-y-2 p-6">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
            </div>
          ) : customersQuery.isError ? (
            <div className="p-6">
              <ErrorState
                retryLabel="Thử lại"
                onRetry={() => customersQuery.refetch()}
                title="Không tải được danh sách khách hàng"
              />
            </div>
          ) : !customersQuery.data?.items.length ? (
            <EmptyState title="Chưa có khách hàng nào" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Mã KH</TableHead>
                  <TableHead>Khách hàng</TableHead>
                  <TableHead>Loại</TableHead>
                  <TableHead>Liên hệ</TableHead>
                  <TableHead>Phân khúc</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {customersQuery.data.items.map((c) => (
                  <TableRow key={c.id} className={!c.isActive ? 'opacity-60' : undefined}>
                    <TableCell className="font-mono text-xs">{c.customerCode}</TableCell>
                    <TableCell>
                      <div className="font-medium">{c.fullName}</div>
                      {c.companyName && (
                        <div className="text-muted-foreground text-xs">{c.companyName}</div>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={c.type === 'CORPORATE' ? 'default' : 'secondary'}>
                        {c.type === 'CORPORATE' ? 'Doanh nghiệp' : 'Cá nhân'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs">
                      <div>{c.phone}</div>
                      <div className="text-muted-foreground">{c.email ?? c.province ?? '—'}</div>
                    </TableCell>
                    <TableCell>
                      {c.segment ? (
                        <Badge variant="outline">{c.segment.name}</Badge>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={c.isActive ? 'default' : 'secondary'}>
                        {c.isActive ? 'Hoạt động' : 'Đã ngừng'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {canUpdate && (
                        <div className="flex justify-end gap-1">
                          <Button size="sm" variant="ghost" onClick={() => openEdit(c)}>
                            <Pencil className="size-3.5" />
                            Sửa
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={toggleActiveMut.isPending}
                            onClick={() => toggleActiveMut.mutate(c)}
                            className={c.isActive ? 'text-destructive' : 'text-emerald-600'}
                          >
                            <Power className="size-3.5" />
                            {c.isActive ? 'Ngừng' : 'Mở lại'}
                          </Button>
                        </div>
                      )}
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
