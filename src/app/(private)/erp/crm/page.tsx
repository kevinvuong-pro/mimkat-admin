'use client';

import { toast } from 'sonner';
import { useState } from 'react';
import { Plus, Calendar, UserCheck } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import {
  listLeads,
  createLead,
  listTestDrives,
  createTestDrive,
  updateTestDrive,
  listVehicleUnits,
  transitionLeadStatus,
  convertLeadToCustomer,
} from '@/services/erp-ops';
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
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { SearchInput } from '@/components/ui/search-input';
import type { LeadSource, LeadStatus } from '@/types/api/erp-ops';
import { formatVnd, formatDate } from '@/lib/formatting/formatters';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { Tabs, TabsList, TabsContent, TabsTrigger } from '@/components/ui/tabs';

const LEAD_STATUS_LABELS: Record<string, string> = {
  NEW: 'Mới',
  LOST: 'Thất bại',
  WON: 'Thành công',
  OPPORTUNITY: 'Cơ hội',
  QUALIFIED: 'Tiềm năng',
  CONTACTED: 'Đã liên hệ',
};

const NEXT_LEAD_STATUS: Partial<Record<LeadStatus, LeadStatus>> = {
  NEW: 'CONTACTED',
  OPPORTUNITY: 'WON',
  CONTACTED: 'QUALIFIED',
  QUALIFIED: 'OPPORTUNITY',
};

const LEAD_SOURCE_LABELS: Record<string, string> = {
  ZALO: 'Zalo',
  OTHER: 'Khác',
  EVENT: 'Sự kiện',
  WEBSITE: 'Website',
  PHONE: 'Điện thoại',
  FACEBOOK: 'Facebook',
  SHOWROOM: 'Showroom',
  REFERRAL: 'Giới thiệu',
};

const TEST_DRIVE_STATUS_LABELS: Record<string, string> = {
  CANCELLED: 'Đã hủy',
  NO_SHOW: 'Không đến',
  SCHEDULED: 'Đã đặt lịch',
  COMPLETED: 'Đã hoàn thành',
};

export default function ErpCrmPage() {
  const queryClient = useQueryClient();

  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [phone, setPhone] = useState('');
  const [budget, setBudget] = useState('');
  const [search, setSearch] = useState('');
  // Test Drive modal state
  const [tdOpen, setTdOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [tdLeadId, setTdLeadId] = useState('');
  const [tdLicense, setTdLicense] = useState('');
  // Create Lead modal state
  const [leadOpen, setLeadOpen] = useState(false);
  const [lostReason, setLostReason] = useState('');
  const [tdVehicleId, setTdVehicleId] = useState('');
  const [tdScheduledAt, setTdScheduledAt] = useState('');
  const [interestedModel, setInterestedModel] = useState('');
  const [source, setSource] = useState<LeadSource>('SHOWROOM');
  // Lost reason modal state
  const [lostLeadId, setLostLeadId] = useState<null | string>(null);

  const testDrivesQuery = useQuery({
    queryKey: ['erp', 'crm', 'test-drives'],
    queryFn: () => listTestDrives({ page: 1, limit: 50 }),
  });
  const vehiclesQuery = useQuery({
    enabled: tdOpen,
    queryKey: ['erp', 'inventory', 'vehicles', 'IN_STOCK'],
    queryFn: () => listVehicleUnits({ page: 1, limit: 50, status: 'IN_STOCK' }),
  });
  const leadsQuery = useQuery({
    queryKey: ['erp', 'crm', 'leads', search],
    queryFn: () => listLeads({ page: 1, limit: 50, search: search || undefined }),
  });

  const createTdMut = useMutation({
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : 'Không thể đặt lịch lái thử'),
    mutationFn: () =>
      createTestDrive({
        leadId: tdLeadId,
        licenseNumber: tdLicense || undefined,
        vehicleUnitId: tdVehicleId || undefined,
        scheduledAt: new Date(tdScheduledAt).toISOString(),
      }),
    onSuccess: () => {
      toast.success('Đã đặt lịch lái thử');
      setTdOpen(false);
      setTdLeadId('');
      setTdVehicleId('');
      setTdScheduledAt('');
      setTdLicense('');
      queryClient.invalidateQueries({ queryKey: ['erp', 'crm', 'test-drives'] });
    },
  });
  const updateTdMut = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Cập nhật thất bại'),
    mutationFn: (p: { id: string; status: 'CANCELLED' | 'COMPLETED' }) =>
      updateTestDrive(p.id, { status: p.status }),
    onSuccess: () => {
      toast.success('Đã cập nhật lịch lái thử');
      queryClient.invalidateQueries({ queryKey: ['erp', 'crm', 'test-drives'] });
    },
  });
  const createLeadMut = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Không thể tạo Lead'),
    mutationFn: () =>
      createLead({
        phone,
        source,
        fullName,
        email: email || undefined,
        notes: notes || undefined,
        budgetAmount: budget ? Number(budget) : undefined,
        interestedModelText: interestedModel || undefined,
      }),
    onSuccess: () => {
      toast.success('Đã tạo Lead mới');
      setLeadOpen(false);
      setFullName('');
      setPhone('');
      setEmail('');
      setInterestedModel('');
      setBudget('');
      setNotes('');
      queryClient.invalidateQueries({ queryKey: ['erp', 'crm', 'leads'] });
    },
  });
  const convertMutation = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Chuyển đổi thất bại'),
    mutationFn: (id: string) => convertLeadToCustomer(id),
    onSuccess: () => {
      toast.success('Đã chuyển đổi Lead thành Khách hàng');
      queryClient.invalidateQueries({ queryKey: ['erp', 'crm', 'leads'] });
    },
  });
  const statusMut = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Không thể đổi trạng thái'),
    mutationFn: (p: { id: string; reason?: string; status: LeadStatus }) =>
      transitionLeadStatus(p.id, p.status, p.reason),
    onSuccess: () => {
      toast.success('Đã cập nhật trạng thái Lead');
      setLostLeadId(null);
      setLostReason('');
      queryClient.invalidateQueries({ queryKey: ['erp', 'crm', 'leads'] });
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="CRM & Lái thử"
        icon={<UserCheck className="size-5" />}
        description="Quản lý khách hàng tiềm năng (Leads), lịch chăm sóc, lái thử và chuyển đổi khách hàng."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={search}
              className="w-56"
              onChange={setSearch}
              clearLabel="Xóa tìm kiếm"
              onClear={() => setSearch('')}
              placeholder="Tìm Lead, SĐT, dòng xe..."
            />
            <Dialog open={tdOpen} onOpenChange={setTdOpen}>
              <DialogTrigger asChild>
                <Button size="sm" variant="outline">
                  <Calendar className="size-4" />
                  Đặt lái thử
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Đặt lịch lái thử</DialogTitle>
                </DialogHeader>
                <div className="grid gap-3 py-2">
                  <div className="grid gap-1.5">
                    <Label>Khách hàng tiềm năng (Lead) *</Label>
                    <Select value={tdLeadId} onValueChange={setTdLeadId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Chọn Lead" />
                      </SelectTrigger>
                      <SelectContent>
                        {leadsQuery.data?.items.map((l) => (
                          <SelectItem key={l.id} value={l.id}>
                            {l.leadCode} — {l.fullName} ({l.phone})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Xe lái thử (tùy chọn)</Label>
                    <Select value={tdVehicleId} onValueChange={setTdVehicleId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Chọn xe IN_STOCK" />
                      </SelectTrigger>
                      <SelectContent>
                        {vehiclesQuery.data?.items.map((v) => (
                          <SelectItem key={v.id} value={v.id}>
                            {v.version.model.brand.name} {v.version.model.name} — {v.vin}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="grid gap-1.5">
                      <Label>Thời gian lái thử *</Label>
                      <Input
                        type="datetime-local"
                        value={tdScheduledAt}
                        onChange={(e) => setTdScheduledAt(e.target.value)}
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label>Số GPLX</Label>
                      <Input value={tdLicense} onChange={(e) => setTdLicense(e.target.value)} />
                    </div>
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setTdOpen(false)}>
                    Hủy
                  </Button>
                  <Button
                    onClick={() => createTdMut.mutate()}
                    disabled={!tdLeadId || !tdScheduledAt || createTdMut.isPending}
                  >
                    {createTdMut.isPending ? 'Đang lưu...' : 'Xác nhận đặt lịch'}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            <Dialog open={leadOpen} onOpenChange={setLeadOpen}>
              <DialogTrigger asChild>
                <Button size="sm">
                  <Plus className="size-4" />
                  Thêm Lead
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Thêm khách hàng tiềm năng (Lead)</DialogTitle>
                </DialogHeader>
                <div className="grid gap-3 py-2">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="grid gap-1.5">
                      <Label>Họ tên *</Label>
                      <Input value={fullName} onChange={(e) => setFullName(e.target.value)} />
                    </div>
                    <div className="grid gap-1.5">
                      <Label>Số điện thoại *</Label>
                      <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="grid gap-1.5">
                      <Label>Email</Label>
                      <Input value={email} onChange={(e) => setEmail(e.target.value)} />
                    </div>
                    <div className="grid gap-1.5">
                      <Label>Nguồn</Label>
                      <Select value={source} onValueChange={(v) => setSource(v as LeadSource)}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(LEAD_SOURCE_LABELS).map(([k, label]) => (
                            <SelectItem key={k} value={k}>
                              {label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="grid gap-1.5">
                      <Label>Dòng xe quan tâm</Label>
                      <Input
                        value={interestedModel}
                        placeholder="VD: Toyota Vios 1.5G"
                        onChange={(e) => setInterestedModel(e.target.value)}
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label>Ngân sách (VND)</Label>
                      <Input
                        type="number"
                        value={budget}
                        placeholder="VD: 800000000"
                        onChange={(e) => setBudget(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Ghi chú</Label>
                    <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setLeadOpen(false)}>
                    Hủy
                  </Button>
                  <Button
                    onClick={() => createLeadMut.mutate()}
                    disabled={!fullName.trim() || !phone.trim() || createLeadMut.isPending}
                  >
                    {createLeadMut.isPending ? 'Đang lưu...' : 'Lưu Lead'}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        }
      />

      <Dialog open={Boolean(lostLeadId)} onOpenChange={(o) => !o && setLostLeadId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Đánh dấu Lead thất bại</DialogTitle>
          </DialogHeader>
          <div className="grid gap-1.5 py-2">
            <Label>Lý do mất khách *</Label>
            <Textarea
              value={lostReason}
              onChange={(e) => setLostReason(e.target.value)}
              placeholder="VD: Khách chọn đối thủ cạnh tranh / chưa đủ ngân sách"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLostLeadId(null)}>
              Hủy
            </Button>
            <Button
              variant="destructive"
              disabled={!lostReason.trim() || statusMut.isPending}
              onClick={() =>
                lostLeadId &&
                statusMut.mutate({ id: lostLeadId, status: 'LOST', reason: lostReason })
              }
            >
              Xác nhận thất bại
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Tabs defaultValue="leads" className="space-y-4">
        <TabsList>
          <TabsTrigger value="leads" className="gap-1.5">
            <UserCheck className="size-4" />
            Leads
          </TabsTrigger>
          <TabsTrigger className="gap-1.5" value="test-drives">
            <Calendar className="size-4" />
            Lịch lái thử
          </TabsTrigger>
        </TabsList>

        <TabsContent value="leads">
          <Card>
            <CardContent className="p-0">
              {leadsQuery.isLoading ? (
                <div className="space-y-2 p-6">
                  <Skeleton className="h-8 w-full" />
                  <Skeleton className="h-8 w-full" />
                </div>
              ) : leadsQuery.isError ? (
                <div className="p-6">
                  <ErrorState
                    retryLabel="Thử lại"
                    onRetry={() => leadsQuery.refetch()}
                    title="Không tải được danh sách Leads"
                  />
                </div>
              ) : !leadsQuery.data?.items.length ? (
                <EmptyState title="Chưa có Lead nào" />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Mã</TableHead>
                      <TableHead>Khách hàng tiềm năng</TableHead>
                      <TableHead>Xe quan tâm</TableHead>
                      <TableHead className="text-right">Ngân sách</TableHead>
                      <TableHead>Trạng thái</TableHead>
                      <TableHead className="text-right">Thao tác</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {leadsQuery.data.items.map((lead) => {
                      const next = NEXT_LEAD_STATUS[lead.status];
                      return (
                        <TableRow key={lead.id}>
                          <TableCell className="font-mono text-xs">{lead.leadCode}</TableCell>
                          <TableCell>
                            <div className="font-medium">{lead.fullName}</div>
                            <div className="text-muted-foreground text-xs">
                              {lead.phone} · {LEAD_SOURCE_LABELS[lead.source] ?? lead.source}
                            </div>
                          </TableCell>
                          <TableCell className="text-sm">
                            {lead.interestedModelText ?? '—'}
                          </TableCell>
                          <TableCell className="text-right">
                            {lead.budgetAmount ? formatVnd(lead.budgetAmount) : '—'}
                          </TableCell>
                          <TableCell>
                            <Badge variant={lead.status === 'WON' ? 'default' : 'outline'}>
                              {LEAD_STATUS_LABELS[lead.status] ?? lead.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1.5">
                              {next && (
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  disabled={statusMut.isPending}
                                  onClick={() => statusMut.mutate({ id: lead.id, status: next })}
                                >
                                  → {LEAD_STATUS_LABELS[next]}
                                </Button>
                              )}
                              {lead.status !== 'WON' && lead.status !== 'LOST' && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="text-destructive"
                                  onClick={() => setLostLeadId(lead.id)}
                                >
                                  Mất
                                </Button>
                              )}
                              {lead.convertedCustomer ? (
                                <Badge variant="secondary">
                                  {lead.convertedCustomer.customerCode}
                                </Badge>
                              ) : (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={convertMutation.isPending}
                                  onClick={() => convertMutation.mutate(lead.id)}
                                >
                                  Chuyển thành KH
                                </Button>
                              )}
                            </div>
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

        <TabsContent value="test-drives">
          <Card>
            <CardContent className="p-0">
              {testDrivesQuery.isLoading ? (
                <div className="p-6">
                  <Skeleton className="h-24 w-full" />
                </div>
              ) : !testDrivesQuery.data?.items.length ? (
                <EmptyState title="Chưa có lịch lái thử nào" />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Mã</TableHead>
                      <TableHead>Khách hàng</TableHead>
                      <TableHead>Xe lái thử</TableHead>
                      <TableHead>Thời gian</TableHead>
                      <TableHead>Trạng thái</TableHead>
                      <TableHead className="text-right">Thao tác</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {testDrivesQuery.data.items.map((td) => (
                      <TableRow key={td.id}>
                        <TableCell className="font-mono text-xs">{td.testDriveCode}</TableCell>
                        <TableCell>{td.lead.fullName}</TableCell>
                        <TableCell>
                          {td.vehicleUnit
                            ? `${td.vehicleUnit.version.model.brand.name} ${td.vehicleUnit.version.model.name} (${td.vehicleUnit.vin})`
                            : 'Chưa gán xe'}
                        </TableCell>
                        <TableCell>{formatDate(td.scheduledAt, 'vi')}</TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {TEST_DRIVE_STATUS_LABELS[td.status] ?? td.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          {td.status === 'SCHEDULED' && (
                            <div className="flex justify-end gap-1.5">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  updateTdMut.mutate({ id: td.id, status: 'COMPLETED' })
                                }
                              >
                                Hoàn thành
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="text-destructive"
                                onClick={() =>
                                  updateTdMut.mutate({ id: td.id, status: 'CANCELLED' })
                                }
                              >
                                Hủy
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
        </TabsContent>
      </Tabs>
    </div>
  );
}
