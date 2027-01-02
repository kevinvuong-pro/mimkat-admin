'use client';

import {
  Plus,
  Users,
  XCircle,
  Calendar,
  Sparkles,
  UserCheck,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useState } from 'react';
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

const LEAD_STATUS_VARIANT: Record<
  string,
  'info' | 'outline' | 'success' | 'warning' | 'secondary' | 'destructive'
> = {
  NEW: 'info',
  WON: 'success',
  QUALIFIED: 'info',
  LOST: 'destructive',
  CONTACTED: 'secondary',
  OPPORTUNITY: 'warning',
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

const TD_STATUS_VARIANT: Record<string, 'info' | 'success' | 'secondary' | 'destructive'> = {
  SCHEDULED: 'info',
  COMPLETED: 'success',
  NO_SHOW: 'secondary',
  CANCELLED: 'destructive',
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
  const [statusFilter, setStatusFilter] = useState('ALL');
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

  const allLeads = leadsQuery.data?.items ?? [];
  const allTds = testDrivesQuery.data?.items ?? [];
  const filteredLeads =
    statusFilter === 'ALL' ? allLeads : allLeads.filter((l) => l.status === statusFilter);

  const countByStatus = (s: string) => allLeads.filter((l) => l.status === s).length;
  const newCount = countByStatus('NEW');
  const wonCount = countByStatus('WON');
  const activePipelineCount =
    countByStatus('CONTACTED') + countByStatus('QUALIFIED') + countByStatus('OPPORTUNITY');
  const scheduledTdCount = allTds.filter((t) => t.status === 'SCHEDULED').length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="CRM & Lái thử"
        icon={<UserCheck className="size-5" />}
        description="Quản lý khách hàng tiềm năng (Leads), lịch chăm sóc, lái thử và chuyển đổi khách hàng."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Dialog open={tdOpen} onOpenChange={setTdOpen}>
              <DialogTrigger asChild>
                <Button size="sm" variant="outline">
                  <Calendar className="size-4" />
                  Đặt lái thử
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                  <DialogTitle>Đặt lịch lái thử</DialogTitle>
                  <DialogDescription>
                    Chọn khách hàng tiềm năng và xe sẵn sàng tại showroom.
                  </DialogDescription>
                </DialogHeader>
                <div className="grid gap-3 py-2">
                  <div className="grid gap-1.5">
                    <Label>Khách hàng tiềm năng (Lead) *</Label>
                    <Select value={tdLeadId} onValueChange={setTdLeadId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Chọn Lead" />
                      </SelectTrigger>
                      <SelectContent>
                        {allLeads.map((l) => (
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
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                      <Input
                        value={tdLicense}
                        placeholder="VD: 790123456789"
                        onChange={(e) => setTdLicense(e.target.value)}
                      />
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
                    {createTdMut.isPending && <ErpSubmitSpinner />}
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
              <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                  <DialogTitle>Thêm khách hàng tiềm năng (Lead)</DialogTitle>
                  <DialogDescription>
                    Ghi nhận thông tin liên hệ và nhu cầu mua xe của khách hàng.
                  </DialogDescription>
                </DialogHeader>
                <div className="grid gap-3 py-2">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="grid gap-1.5">
                      <Label>Họ tên *</Label>
                      <Input
                        value={fullName}
                        placeholder="VD: Nguyễn Văn A"
                        onChange={(e) => setFullName(e.target.value)}
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label>Số điện thoại *</Label>
                      <Input
                        value={phone}
                        placeholder="VD: 0901234567"
                        onChange={(e) => setPhone(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="grid gap-1.5">
                      <Label>Email</Label>
                      <Input
                        value={email}
                        placeholder="example@email.com"
                        onChange={(e) => setEmail(e.target.value)}
                      />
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
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                    <Textarea
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Nhu cầu màu sắc, thời gian dự kiến mua..."
                    />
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
                    {createLeadMut.isPending && <ErpSubmitSpinner />}
                    {createLeadMut.isPending ? 'Đang lưu...' : 'Lưu Lead'}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        }
      />

      {/* KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <ErpStatCard
          tone="primary"
          label="Tổng Leads"
          icon={<Users className="size-4" />}
          sub={`Đang hiển thị ${allLeads.length} hồ sơ`}
          value={leadsQuery.data?.meta?.total ?? allLeads.length}
        />
        <ErpStatCard
          tone="info"
          label="Lead mới"
          value={newCount}
          sub="Cần liên hệ tư vấn"
          icon={<Sparkles className="size-4" />}
        />
        <ErpStatCard
          tone="warning"
          label="Đang chăm sóc"
          value={activePipelineCount}
          sub="Đã liên hệ / Tiềm năng / Cơ hội"
          icon={<UserCheck className="size-4" />}
        />
        <ErpStatCard
          tone="success"
          value={wonCount}
          label="Thành công"
          icon={<CheckCircle2 className="size-4" />}
          sub={`Lịch lái thử sắp tới: ${scheduledTdCount}`}
        />
      </div>

      {/* Lost Reason Dialog */}
      <Dialog open={Boolean(lostLeadId)} onOpenChange={(o) => !o && setLostLeadId(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Đánh dấu Lead thất bại</DialogTitle>
            <DialogDescription>Ghi rõ lý do để cải thiện tỷ lệ chuyển đổi.</DialogDescription>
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
              {statusMut.isPending && <ErpSubmitSpinner />}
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
            <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-[10px] tabular-nums">
              {allLeads.length}
            </Badge>
          </TabsTrigger>
          <TabsTrigger className="gap-1.5" value="test-drives">
            <Calendar className="size-4" />
            Lịch lái thử
            <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-[10px] tabular-nums">
              {allTds.length}
            </Badge>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="leads">
          <Card className="gap-0 overflow-hidden py-0">
            <ErpToolbar countLabel="Lead" count={filteredLeads.length}>
              <SearchInput
                value={search}
                className="w-60"
                onChange={setSearch}
                clearLabel="Xóa tìm kiếm"
                onClear={() => setSearch('')}
                placeholder="Tìm Lead, SĐT, dòng xe..."
              />
              <ErpFilterPills
                value={statusFilter}
                onChange={setStatusFilter}
                options={[
                  { value: 'ALL', label: 'Tất cả', count: allLeads.length },
                  { label: 'Mới', value: 'NEW', count: countByStatus('NEW') },
                  { value: 'CONTACTED', label: 'Đã liên hệ', count: countByStatus('CONTACTED') },
                  { label: 'Tiềm năng', value: 'QUALIFIED', count: countByStatus('QUALIFIED') },
                  { label: 'Cơ hội', value: 'OPPORTUNITY', count: countByStatus('OPPORTUNITY') },
                  { value: 'WON', label: 'Thành công', count: countByStatus('WON') },
                  { value: 'LOST', label: 'Thất bại', count: countByStatus('LOST') },
                ]}
              />
            </ErpToolbar>
            <CardContent className="p-0">
              {leadsQuery.isLoading ? (
                <ErpTableSkeleton cols={6} rows={6} />
              ) : leadsQuery.isError ? (
                <div className="p-6">
                  <ErrorState
                    retryLabel="Thử lại"
                    onRetry={() => leadsQuery.refetch()}
                    title="Không tải được danh sách Leads"
                  />
                </div>
              ) : !filteredLeads.length ? (
                <EmptyState
                  icon={<UserCheck className="size-5" />}
                  description="Tạo khách hàng tiềm năng mới để bắt đầu theo dõi pipeline bán hàng."
                  title={
                    statusFilter !== 'ALL' || search
                      ? 'Không tìm thấy Lead phù hợp'
                      : 'Chưa có Lead nào'
                  }
                  action={
                    statusFilter !== 'ALL' || search ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setStatusFilter('ALL');
                          setSearch('');
                        }}
                      >
                        Xóa bộ lọc
                      </Button>
                    ) : (
                      <Button size="sm" onClick={() => setLeadOpen(true)}>
                        <Plus className="size-4" />
                        Thêm Lead đầu tiên
                      </Button>
                    )
                  }
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/35 hover:bg-muted/35">
                      <TableHead>Mã</TableHead>
                      <TableHead>Khách hàng tiềm năng</TableHead>
                      <TableHead>Xe quan tâm</TableHead>
                      <TableHead className="text-right">Ngân sách</TableHead>
                      <TableHead>Trạng thái</TableHead>
                      <TableHead className="text-right">Thao tác</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredLeads.map((lead) => {
                      const next = NEXT_LEAD_STATUS[lead.status];
                      return (
                        <TableRow key={lead.id}>
                          <TableCell className="text-muted-foreground font-mono text-xs font-medium">
                            {lead.leadCode}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2.5">
                              <ErpInitialsAvatar name={lead.fullName} />
                              <div className="min-w-0">
                                <div className="font-medium">{lead.fullName}</div>
                                <div className="text-muted-foreground flex items-center gap-1.5 text-xs">
                                  <a
                                    href={`tel:${lead.phone}`}
                                    className="hover:text-primary hover:underline"
                                  >
                                    {lead.phone}
                                  </a>
                                  <span>·</span>
                                  <span>{LEAD_SOURCE_LABELS[lead.source] ?? lead.source}</span>
                                </div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-sm">
                            {lead.interestedModelText ?? (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          <TableCell className="text-right font-medium tabular-nums">
                            {lead.budgetAmount ? (
                              formatVnd(lead.budgetAmount)
                            ) : (
                              <span className="text-muted-foreground font-normal">—</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <ErpStatusBadge
                              softDanger={lead.status === 'LOST'}
                              label={LEAD_STATUS_LABELS[lead.status] ?? lead.status}
                              variant={LEAD_STATUS_VARIANT[lead.status] ?? 'outline'}
                            />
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
                                  <ArrowRight className="size-3.5" />
                                  {LEAD_STATUS_LABELS[next]}
                                </Button>
                              )}
                              {lead.status !== 'WON' && lead.status !== 'LOST' && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setLostLeadId(lead.id)}
                                  className="text-destructive hover:text-destructive"
                                >
                                  <XCircle className="size-3.5" />
                                  Mất
                                </Button>
                              )}
                              {lead.status === 'LOST' && (
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  disabled={statusMut.isPending}
                                  onClick={() => statusMut.mutate({ id: lead.id, status: 'NEW' })}
                                >
                                  Mở lại
                                </Button>
                              )}
                              {lead.convertedCustomer ? (
                                <Badge variant="success">
                                  {lead.convertedCustomer.customerCode}
                                </Badge>
                              ) : lead.status !== 'LOST' ? (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={convertMutation.isPending}
                                  onClick={() => convertMutation.mutate(lead.id)}
                                >
                                  Chuyển thành KH
                                </Button>
                              ) : null}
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
          <Card className="gap-0 overflow-hidden py-0">
            <ErpToolbar count={allTds.length} countLabel="lịch lái thử">
              <span className="text-muted-foreground text-xs">
                Theo dõi và cập nhật kết quả lái thử của khách hàng
              </span>
            </ErpToolbar>
            <CardContent className="p-0">
              {testDrivesQuery.isLoading ? (
                <ErpTableSkeleton cols={6} rows={5} />
              ) : testDrivesQuery.isError ? (
                <div className="p-6">
                  <ErrorState
                    retryLabel="Thử lại"
                    title="Không tải được lịch lái thử"
                    onRetry={() => testDrivesQuery.refetch()}
                  />
                </div>
              ) : !allTds.length ? (
                <EmptyState
                  title="Chưa có lịch lái thử nào"
                  icon={<Calendar className="size-5" />}
                  description="Đặt lịch lái thử cho khách hàng tiềm năng ngay từ trang này."
                  action={
                    <Button size="sm" onClick={() => setTdOpen(true)}>
                      <Calendar className="size-4" />
                      Đặt lịch lái thử
                    </Button>
                  }
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/35 hover:bg-muted/35">
                      <TableHead>Mã</TableHead>
                      <TableHead>Khách hàng</TableHead>
                      <TableHead>Xe lái thử</TableHead>
                      <TableHead>Thời gian</TableHead>
                      <TableHead>Trạng thái</TableHead>
                      <TableHead className="text-right">Thao tác</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {allTds.map((td) => (
                      <TableRow key={td.id}>
                        <TableCell className="text-muted-foreground font-mono text-xs">
                          {td.testDriveCode}
                        </TableCell>
                        <TableCell className="font-medium">{td.lead.fullName}</TableCell>
                        <TableCell>
                          {td.vehicleUnit ? (
                            <div>
                              <div className="text-sm font-medium">
                                {td.vehicleUnit.version.model.brand.name}{' '}
                                {td.vehicleUnit.version.model.name}
                              </div>
                              <div className="text-muted-foreground font-mono text-xs">
                                {td.vehicleUnit.vin}
                              </div>
                            </div>
                          ) : (
                            <span className="text-muted-foreground text-xs">Chưa gán xe</span>
                          )}
                        </TableCell>
                        <TableCell className="text-sm tabular-nums">
                          {formatDate(td.scheduledAt, 'vi')}
                        </TableCell>
                        <TableCell>
                          <ErpStatusBadge
                            softDanger={td.status === 'CANCELLED'}
                            variant={TD_STATUS_VARIANT[td.status] ?? 'outline'}
                            label={TEST_DRIVE_STATUS_LABELS[td.status] ?? td.status}
                          />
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
                                <CheckCircle2 className="size-3.5" />
                                Hoàn thành
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="text-destructive hover:text-destructive"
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
