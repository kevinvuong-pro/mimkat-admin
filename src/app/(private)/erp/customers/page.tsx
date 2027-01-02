'use client';

import { toast } from 'sonner';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, User, Power, Users, Pencil, Building2, CheckCircle2 } from 'lucide-react';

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
  ErpStatusBadge,
  ErpSubmitSpinner,
  ErpTableSkeleton,
  ErpInitialsAvatar,
} from '@/app/(private)/erp/_components/erp-ui';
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
  const [typeFilter, setTypeFilter] = useState('ALL');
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

  const allCustomers = customersQuery.data?.items ?? [];
  const individualCount = allCustomers.filter((c) => c.type === 'INDIVIDUAL').length;
  const corporateCount = allCustomers.filter((c) => c.type === 'CORPORATE').length;
  const activeCount = allCustomers.filter((c) => c.isActive).length;
  const filteredCustomers =
    typeFilter === 'ALL' ? allCustomers : allCustomers.filter((c) => c.type === typeFilter);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Khách hàng"
        icon={<Users className="size-5" />}
        description="Quản lý hồ sơ khách hàng cá nhân, doanh nghiệp và phân khúc khách hàng."
        actions={
          canCreate || editing ? (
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
              <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                  <DialogTitle>
                    {editing ? `Sửa khách hàng ${editing.customerCode}` : 'Thêm khách hàng mới'}
                  </DialogTitle>
                  <DialogDescription>
                    Lưu trữ thông tin liên hệ phục vụ báo giá, hợp đồng và hậu mãi.
                  </DialogDescription>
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
                      <Input value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
                    </div>
                  )}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="grid gap-1.5">
                      <Label>Số điện thoại *</Label>
                      <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
                    </div>
                    <div className="grid gap-1.5">
                      <Label>Email</Label>
                      <Input value={email} onChange={(e) => setEmail(e.target.value)} />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                      <Input
                        value={taxCode}
                        className="font-mono"
                        onChange={(e) => setTaxCode(e.target.value)}
                      />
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
                    {saveMutation.isPending && <ErpSubmitSpinner />}
                    {saveMutation.isPending ? 'Đang lưu...' : 'Lưu khách hàng'}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          ) : undefined
        }
      />

      {/* KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <ErpStatCard
          tone="primary"
          label="Tổng khách hàng"
          icon={<Users className="size-4" />}
          value={customersQuery.data?.meta?.total ?? allCustomers.length}
        />
        <ErpStatCard
          tone="success"
          value={activeCount}
          label="Đang hoạt động"
          icon={<CheckCircle2 className="size-4" />}
        />
        <ErpStatCard
          tone="info"
          value={individualCount}
          label="Khách hàng cá nhân"
          icon={<User className="size-4" />}
        />
        <ErpStatCard
          tone="warning"
          value={corporateCount}
          label="Khách hàng doanh nghiệp"
          icon={<Building2 className="size-4" />}
        />
      </div>

      <Card className="gap-0 overflow-hidden py-0">
        <ErpToolbar countLabel="khách hàng" count={filteredCustomers.length}>
          <SearchInput
            value={search}
            className="w-60"
            onChange={setSearch}
            clearLabel="Xóa tìm kiếm"
            onClear={() => setSearch('')}
            placeholder="Tìm tên, SĐT, mã KH..."
          />
          <ErpFilterPills
            value={typeFilter}
            onChange={setTypeFilter}
            options={[
              { value: 'ALL', label: 'Tất cả', count: allCustomers.length },
              { label: 'Cá nhân', value: 'INDIVIDUAL', count: individualCount },
              { value: 'CORPORATE', count: corporateCount, label: 'Doanh nghiệp' },
            ]}
          />
        </ErpToolbar>
        <CardContent className="p-0">
          {customersQuery.isLoading ? (
            <ErpTableSkeleton cols={7} rows={6} />
          ) : customersQuery.isError ? (
            <div className="p-6">
              <ErrorState
                retryLabel="Thử lại"
                onRetry={() => customersQuery.refetch()}
                title="Không tải được danh sách khách hàng"
              />
            </div>
          ) : !filteredCustomers.length ? (
            <EmptyState
              icon={<Users className="size-5" />}
              description="Thêm khách hàng mới hoặc chuyển đổi từ Lead trong phân hệ CRM."
              title={
                search || typeFilter !== 'ALL'
                  ? 'Không tìm thấy khách hàng phù hợp'
                  : 'Chưa có khách hàng nào'
              }
              action={
                canCreate ? (
                  <Button
                    size="sm"
                    onClick={() => {
                      resetForm();
                      setOpen(true);
                    }}
                  >
                    <Plus className="size-4" />
                    Thêm khách hàng
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/35 hover:bg-muted/35">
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
                {filteredCustomers.map((c) => (
                  <TableRow key={c.id} className={!c.isActive ? 'opacity-60' : undefined}>
                    <TableCell className="text-muted-foreground font-mono text-xs">
                      {c.customerCode}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <ErpInitialsAvatar name={c.fullName} />
                        <div>
                          <div className="font-medium">{c.fullName}</div>
                          {c.companyName && (
                            <div className="text-muted-foreground text-xs">{c.companyName}</div>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <ErpStatusBadge
                        dot={false}
                        variant={c.type === 'CORPORATE' ? 'info' : 'secondary'}
                        label={c.type === 'CORPORATE' ? 'Doanh nghiệp' : 'Cá nhân'}
                      />
                    </TableCell>
                    <TableCell className="text-xs">
                      <a
                        href={`tel:${c.phone}`}
                        className="hover:text-primary font-medium hover:underline"
                      >
                        {c.phone}
                      </a>
                      <div className="text-muted-foreground">
                        {c.email ? (
                          <a
                            href={`mailto:${c.email}`}
                            className="hover:text-primary hover:underline"
                          >
                            {c.email}
                          </a>
                        ) : (
                          (c.province ?? '—')
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      {c.segment ? (
                        <Badge variant="outline">{c.segment.name}</Badge>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <ErpStatusBadge
                        label={c.isActive ? 'Hoạt động' : 'Đã ngừng'}
                        variant={c.isActive ? 'success' : 'secondary'}
                      />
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
                            className={
                              c.isActive
                                ? 'text-destructive hover:text-destructive'
                                : 'text-emerald-600 hover:text-emerald-700'
                            }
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
