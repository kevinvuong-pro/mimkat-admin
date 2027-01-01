'use client';

import { toast } from 'sonner';
import { useState } from 'react';
import { Plus, Power, Users, Building2, ShieldAlert } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import {
  listEmployees,
  createEmployee,
  updateEmployee,
  listDepartments,
  createDepartment,
  updateDepartment,
  listApprovalRules,
  createApprovalRule,
  updateApprovalRule,
  listRbacUsersForErp,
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
import { formatVnd } from '@/lib/formatting/formatters';
import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { Tabs, TabsList, TabsContent, TabsTrigger } from '@/components/ui/tabs';

const MODULE_LABELS: Record<string, string> = {
  PURCHASE_ORDER: 'Đơn mua hàng',
  REPAIR_QUOTE: 'Báo giá sửa chữa',
  SALES_DISCOUNT: 'Chiết khấu bán xe',
  INVENTORY_ADJUSTMENT: 'Điều chỉnh kho',
};

export default function ErpOrgPage() {
  const queryClient = useQueryClient();

  const [empPos, setEmpPos] = useState('');
  const [deptCode, setDeptCode] = useState('');
  const [deptDesc, setDeptDesc] = useState('');
  const [deptName, setDeptName] = useState('');
  const [ruleCode, setRuleCode] = useState('');
  const [ruleName, setRuleName] = useState('');
  // Create Employee
  const [empOpen, setEmpOpen] = useState(false);
  const [tab, setTab] = useState('departments');
  const [empDeptId, setEmpDeptId] = useState('');
  const [empUserId, setEmpUserId] = useState('');
  // Create Department
  const [deptOpen, setDeptOpen] = useState(false);
  // Create Approval Rule
  const [ruleOpen, setRuleOpen] = useState(false);
  const [ruleAmount, setRuleAmount] = useState('');
  const [rulePercent, setRulePercent] = useState('');
  const [ruleRole, setRuleRole] = useState('sales-manager');
  const [ruleModule, setRuleModule] = useState<
    'REPAIR_QUOTE' | 'PURCHASE_ORDER' | 'SALES_DISCOUNT' | 'INVENTORY_ADJUSTMENT'
  >('SALES_DISCOUNT');

  const usersQuery = useQuery({
    enabled: empOpen,
    queryKey: ['rbac', 'users', 'select'],
    queryFn: () => listRbacUsersForErp(),
  });
  const rulesQuery = useQuery({
    queryKey: ['erp', 'org', 'approval-rules'],
    queryFn: () => listApprovalRules(),
  });
  const employeesQuery = useQuery({
    queryKey: ['erp', 'org', 'employees'],
    queryFn: () => listEmployees({ page: 1, limit: 50 }),
  });
  const departmentsQuery = useQuery({
    queryKey: ['erp', 'org', 'departments'],
    queryFn: () => listDepartments({ page: 1, limit: 50 }),
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['erp', 'org'] });

  const toggleDeptMut = useMutation({
    mutationFn: (d: { id: string; isActive: boolean }) =>
      updateDepartment(d.id, { isActive: !d.isActive }),
    onSuccess: () => {
      toast.success('Đã cập nhật trạng thái phòng ban');
      refresh();
    },
  });

  const toggleEmpMut = useMutation({
    mutationFn: (e: { id: string; isActive: boolean }) =>
      updateEmployee(e.id, { isActive: !e.isActive }),
    onSuccess: () => {
      toast.success('Đã cập nhật trạng thái nhân sự');
      refresh();
    },
  });

  const toggleRuleMut = useMutation({
    mutationFn: (r: { id: string; isActive: boolean }) =>
      updateApprovalRule(r.id, { isActive: !r.isActive }),
    onSuccess: () => {
      toast.success('Đã cập nhật trạng thái quy tắc duyệt');
      refresh();
    },
  });

  const createDeptMut = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Lỗi tạo phòng ban'),
    mutationFn: () =>
      createDepartment({ code: deptCode, name: deptName, description: deptDesc || undefined }),
    onSuccess: () => {
      toast.success('Đã tạo phòng ban mới');
      setDeptOpen(false);
      setDeptCode('');
      setDeptName('');
      setDeptDesc('');
      refresh();
    },
  });

  const createEmpMut = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Lỗi tạo nhân sự'),
    mutationFn: () =>
      createEmployee({
        userId: empUserId,
        position: empPos || undefined,
        departmentId: empDeptId || undefined,
      }),
    onSuccess: () => {
      toast.success('Đã tạo hồ sơ nhân sự');
      setEmpOpen(false);
      setEmpUserId('');
      setEmpDeptId('');
      setEmpPos('');
      refresh();
    },
  });

  const createRuleMut = useMutation({
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Lỗi tạo quy tắc'),
    mutationFn: () =>
      createApprovalRule({
        code: ruleCode,
        name: ruleName,
        module: ruleModule,
        requiredRoleName: ruleRole,
        thresholdAmount: ruleAmount ? Number(ruleAmount) : undefined,
        thresholdPercent: rulePercent ? Number(rulePercent) : undefined,
      }),
    onSuccess: () => {
      toast.success('Đã thêm quy tắc phê duyệt');
      setRuleOpen(false);
      setRuleCode('');
      setRuleName('');
      setRulePercent('');
      setRuleAmount('');
      refresh();
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tổ chức & Nhân sự"
        icon={<Building2 className="size-5" />}
        description="Quản lý phòng ban, hồ sơ nhân viên và quy tắc phê duyệt trong đại lý (1 showroom)."
        actions={
          <div className="flex flex-wrap gap-2">
            {tab === 'departments' && (
              <Dialog open={deptOpen} onOpenChange={setDeptOpen}>
                <DialogTrigger asChild>
                  <Button size="sm">
                    <Plus className="size-4" />
                    Thêm phòng ban
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Thêm phòng ban</DialogTitle>
                  </DialogHeader>
                  <div className="grid gap-3 py-2">
                    <div className="grid gap-1.5">
                      <Label>Mã phòng ban *</Label>
                      <Input
                        value={deptCode}
                        placeholder="VD: CSKH"
                        onChange={(e) => setDeptCode(e.target.value)}
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label>Tên phòng ban *</Label>
                      <Input value={deptName} onChange={(e) => setDeptName(e.target.value)} />
                    </div>
                    <div className="grid gap-1.5">
                      <Label>Mô tả</Label>
                      <Input value={deptDesc} onChange={(e) => setDeptDesc(e.target.value)} />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setDeptOpen(false)}>
                      Hủy
                    </Button>
                    <Button
                      onClick={() => createDeptMut.mutate()}
                      disabled={!deptCode.trim() || !deptName.trim() || createDeptMut.isPending}
                    >
                      Lưu
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            )}
            {tab === 'employees' && (
              <Dialog open={empOpen} onOpenChange={setEmpOpen}>
                <DialogTrigger asChild>
                  <Button size="sm">
                    <Plus className="size-4" />
                    Thêm nhân sự
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Tạo hồ sơ nhân sự từ tài khoản</DialogTitle>
                  </DialogHeader>
                  <div className="grid gap-3 py-2">
                    <div className="grid gap-1.5">
                      <Label>Tài khoản người dùng *</Label>
                      <Select value={empUserId} onValueChange={setEmpUserId}>
                        <SelectTrigger>
                          <SelectValue placeholder="Chọn tài khoản" />
                        </SelectTrigger>
                        <SelectContent>
                          {usersQuery.data?.items.map((u) => (
                            <SelectItem key={u.id} value={u.id}>
                              {u.fullName ?? u.email} ({u.email})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-1.5">
                      <Label>Phòng ban</Label>
                      <Select value={empDeptId} onValueChange={setEmpDeptId}>
                        <SelectTrigger>
                          <SelectValue placeholder="Chọn phòng ban" />
                        </SelectTrigger>
                        <SelectContent>
                          {departmentsQuery.data?.items.map((d) => (
                            <SelectItem key={d.id} value={d.id}>
                              {d.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-1.5">
                      <Label>Chức vụ</Label>
                      <Input value={empPos} onChange={(e) => setEmpPos(e.target.value)} />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setEmpOpen(false)}>
                      Hủy
                    </Button>
                    <Button
                      onClick={() => createEmpMut.mutate()}
                      disabled={!empUserId || createEmpMut.isPending}
                    >
                      Lưu
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            )}
            {tab === 'approvals' && (
              <Dialog open={ruleOpen} onOpenChange={setRuleOpen}>
                <DialogTrigger asChild>
                  <Button size="sm">
                    <Plus className="size-4" />
                    Thêm quy tắc duyệt
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Thêm quy tắc phê duyệt</DialogTitle>
                  </DialogHeader>
                  <div className="grid gap-3 py-2">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="grid gap-1.5">
                        <Label>Mã quy tắc *</Label>
                        <Input value={ruleCode} onChange={(e) => setRuleCode(e.target.value)} />
                      </div>
                      <div className="grid gap-1.5">
                        <Label>Phân hệ</Label>
                        <Select
                          value={ruleModule}
                          onValueChange={(v) => setRuleModule(v as typeof ruleModule)}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {Object.entries(MODULE_LABELS).map(([k, label]) => (
                              <SelectItem key={k} value={k}>
                                {label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="grid gap-1.5">
                      <Label>Tên quy tắc *</Label>
                      <Input value={ruleName} onChange={(e) => setRuleName(e.target.value)} />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="grid gap-1.5">
                        <Label>Ngưỡng % (nếu có)</Label>
                        <Input
                          type="number"
                          value={rulePercent}
                          onChange={(e) => setRulePercent(e.target.value)}
                        />
                      </div>
                      <div className="grid gap-1.5">
                        <Label>Ngưỡng tiền VND</Label>
                        <Input
                          type="number"
                          value={ruleAmount}
                          onChange={(e) => setRuleAmount(e.target.value)}
                        />
                      </div>
                    </div>
                    <div className="grid gap-1.5">
                      <Label>Vai trò được duyệt *</Label>
                      <Input value={ruleRole} onChange={(e) => setRuleRole(e.target.value)} />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setRuleOpen(false)}>
                      Hủy
                    </Button>
                    <Button
                      onClick={() => createRuleMut.mutate()}
                      disabled={!ruleCode.trim() || !ruleName.trim() || createRuleMut.isPending}
                    >
                      Lưu
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            )}
          </div>
        }
      />

      <Tabs value={tab} className="space-y-4" onValueChange={setTab}>
        <TabsList>
          <TabsTrigger className="gap-1.5" value="departments">
            <Building2 className="size-4" />
            Phòng ban
          </TabsTrigger>
          <TabsTrigger value="employees" className="gap-1.5">
            <Users className="size-4" />
            Nhân sự
          </TabsTrigger>
          <TabsTrigger value="approvals" className="gap-1.5">
            <ShieldAlert className="size-4" />
            Quy tắc phê duyệt
          </TabsTrigger>
        </TabsList>

        <TabsContent value="departments">
          <Card>
            <CardContent className="p-0">
              {departmentsQuery.isLoading ? (
                <div className="space-y-2 p-6">
                  <Skeleton className="h-8 w-full" />
                  <Skeleton className="h-8 w-full" />
                </div>
              ) : departmentsQuery.isError ? (
                <div className="p-6">
                  <ErrorState
                    retryLabel="Thử lại"
                    onRetry={() => departmentsQuery.refetch()}
                    title="Không tải được danh sách phòng ban"
                  />
                </div>
              ) : !departmentsQuery.data?.items.length ? (
                <EmptyState title="Chưa có phòng ban nào" />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Mã</TableHead>
                      <TableHead>Tên phòng ban</TableHead>
                      <TableHead>Quản lý</TableHead>
                      <TableHead className="text-right">Số nhân viên</TableHead>
                      <TableHead>Trạng thái</TableHead>
                      <TableHead className="text-right">Thao tác</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {departmentsQuery.data.items.map((dept) => (
                      <TableRow key={dept.id} className={!dept.isActive ? 'opacity-60' : undefined}>
                        <TableCell className="font-mono text-xs font-medium">{dept.code}</TableCell>
                        <TableCell>
                          <div className="font-medium">{dept.name}</div>
                          {dept.description && (
                            <div className="text-muted-foreground text-xs">{dept.description}</div>
                          )}
                        </TableCell>
                        <TableCell>{dept.manager?.fullName ?? '—'}</TableCell>
                        <TableCell className="text-right">{dept._count.employees}</TableCell>
                        <TableCell>
                          <Badge variant={dept.isActive ? 'default' : 'secondary'}>
                            {dept.isActive ? 'Hoạt động' : 'Ngừng'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => toggleDeptMut.mutate(dept)}
                            className={dept.isActive ? 'text-destructive' : 'text-emerald-600'}
                          >
                            <Power className="size-3.5" />
                            {dept.isActive ? 'Ngừng' : 'Mở lại'}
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

        <TabsContent value="employees">
          <Card>
            <CardContent className="p-0">
              {employeesQuery.isLoading ? (
                <div className="space-y-2 p-6">
                  <Skeleton className="h-8 w-full" />
                  <Skeleton className="h-8 w-full" />
                </div>
              ) : employeesQuery.isError ? (
                <div className="p-6">
                  <ErrorState
                    retryLabel="Thử lại"
                    onRetry={() => employeesQuery.refetch()}
                    title="Không tải được danh sách nhân sự"
                  />
                </div>
              ) : !employeesQuery.data?.items.length ? (
                <EmptyState title="Chưa có hồ sơ nhân sự" />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Mã NV</TableHead>
                      <TableHead>Họ tên</TableHead>
                      <TableHead>Phòng ban</TableHead>
                      <TableHead>Chức vụ</TableHead>
                      <TableHead>Vai trò hệ thống</TableHead>
                      <TableHead className="text-right">Thao tác</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {employeesQuery.data.items.map((emp) => (
                      <TableRow key={emp.id} className={!emp.isActive ? 'opacity-60' : undefined}>
                        <TableCell className="font-mono text-xs">{emp.employeeCode}</TableCell>
                        <TableCell>
                          <div className="font-medium">{emp.user.fullName ?? emp.user.email}</div>
                          <div className="text-muted-foreground text-xs">{emp.user.email}</div>
                        </TableCell>
                        <TableCell>{emp.department?.name ?? '—'}</TableCell>
                        <TableCell>{emp.position ?? '—'}</TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            {emp.user.roles.map(({ role }) => (
                              <Badge key={role.id} variant="outline" className="text-xs">
                                {role.name}
                              </Badge>
                            ))}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => toggleEmpMut.mutate(emp)}
                            className={emp.isActive ? 'text-destructive' : 'text-emerald-600'}
                          >
                            <Power className="size-3.5" />
                            {emp.isActive ? 'Ngừng' : 'Mở lại'}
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

        <TabsContent value="approvals">
          <Card>
            <CardContent className="p-0">
              {rulesQuery.isLoading ? (
                <div className="space-y-2 p-6">
                  <Skeleton className="h-8 w-full" />
                  <Skeleton className="h-8 w-full" />
                </div>
              ) : rulesQuery.isError ? (
                <div className="p-6">
                  <ErrorState
                    retryLabel="Thử lại"
                    onRetry={() => rulesQuery.refetch()}
                    title="Không tải được quy tắc phê duyệt"
                  />
                </div>
              ) : !rulesQuery.data?.length ? (
                <EmptyState title="Chưa có quy tắc phê duyệt" />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Mã</TableHead>
                      <TableHead>Tên quy tắc</TableHead>
                      <TableHead>Phân hệ</TableHead>
                      <TableHead className="text-right">Ngưỡng kích hoạt</TableHead>
                      <TableHead>Vai trò duyệt</TableHead>
                      <TableHead className="text-right">Thao tác</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rulesQuery.data.map((rule) => (
                      <TableRow key={rule.id} className={!rule.isActive ? 'opacity-60' : undefined}>
                        <TableCell className="font-mono text-xs">{rule.code}</TableCell>
                        <TableCell>
                          <div className="font-medium">{rule.name}</div>
                          {rule.description && (
                            <div className="text-muted-foreground text-xs">{rule.description}</div>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary">
                            {MODULE_LABELS[rule.module] ?? rule.module}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {rule.thresholdPercent !== null
                            ? `> ${rule.thresholdPercent}%`
                            : rule.thresholdAmount !== null
                              ? `> ${formatVnd(rule.thresholdAmount)}`
                              : 'Luôn duyệt'}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{rule.requiredRoleName}</Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => toggleRuleMut.mutate(rule)}
                            className={rule.isActive ? 'text-destructive' : 'text-emerald-600'}
                          >
                            <Power className="size-3.5" />
                            {rule.isActive ? 'Tắt' : 'Bật'}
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
