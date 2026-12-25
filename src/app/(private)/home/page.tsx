'use client';

import {
  Scale,
  Users,
  Network,
  BookOpen,
  ArrowRight,
  FolderOpen,
  ShieldCheck,
  CalendarDays,
  ClipboardCheck,
  LayoutDashboard,
} from 'lucide-react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';

import { PageHeader } from '@/components/ui/page-header';
import { hasPermission, canViewAccessControl } from '@/lib/auth/permissions';
import { listPersons, listApprovals, listGenealogies } from '@/services/giapha';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

export default function HomePage() {
  const currentUser = useCurrentUserStore((state) => state.currentUser);

  const permissions = currentUser?.permissions ?? [];
  const canReadGenealogies = hasPermission(permissions, 'genealogies', 'read');
  const canReadPersons = hasPermission(permissions, 'persons', 'read');
  const canReadKinship = hasPermission(permissions, 'kinship', 'read');
  const canReadApprovals = hasPermission(permissions, 'approvals', 'read');
  const canReadContent = hasPermission(permissions, 'content', 'read');
  const canAccessControl = canViewAccessControl(permissions);

  const { data: persons } = useQuery({
    enabled: canReadPersons,
    queryKey: ['persons', 'dashboard'],
    queryFn: () => listPersons({ limit: 5 }),
  });
  const { data: genealogies } = useQuery({
    enabled: canReadGenealogies,
    queryKey: ['genealogies', 'dashboard'],
    queryFn: () => listGenealogies({ limit: 5 }),
  });
  const { data: pendingApprovals } = useQuery({
    enabled: canReadApprovals,
    queryKey: ['approvals', 'dashboard-pending'],
    queryFn: () => listApprovals({ limit: 5, status: 'PENDING' }),
  });

  const displayName =
    currentUser?.fullName || currentUser?.username || currentUser?.email || 'Thành viên dòng họ';

  const quickActions = [
    ...(canReadGenealogies
      ? [
          {
            icon: BookOpen,
            href: '/genealogies',
            title: 'Sổ gia phả các dòng họ',
            description: 'Mở sổ gia phả, xem phả đồ bên nội, quản lý các chi phái và tộc nhân.',
          },
        ]
      : []),
    ...(canReadPersons
      ? [
          {
            icon: Users,
            href: '/persons',
            title: 'Danh mục hồ sơ cá nhân',
            description: 'Tra cứu tiểu sử, năm sinh – năm mất Âm/Dương lịch, quê quán và mộ phần.',
          },
        ]
      : []),
    ...(canReadKinship
      ? [
          {
            icon: Scale,
            href: '/kinship',
            title: 'Tra cứu vai vế & Xưng hô',
            description:
              'Xác định nhanh quan hệ họ hàng, vai trên – vai dưới và cách gọi hai chiều.',
          },
        ]
      : []),
    ...(canReadGenealogies
      ? [
          {
            icon: Network,
            href: '/cross-genealogy',
            title: 'Kết nối gia phả Nội – Ngoại',
            description: 'Điều hướng sang gia phả bên ngoại theo đúng người mẹ và quyền được cấp.',
          },
        ]
      : []),
    ...(canReadApprovals
      ? [
          {
            href: '/approvals',
            icon: ClipboardCheck,
            title: 'Đề xuất & Phê duyệt thay đổi',
            description:
              'Gửi thông tin bổ sung vào sổ phả hoặc duyệt đề xuất từ con cháu trong họ.',
          },
        ]
      : []),
    ...(canReadContent
      ? [
          {
            href: '/events',
            icon: CalendarDays,
            title: 'Lịch Giỗ Tổ & Việc họ',
            description:
              'Theo dõi ngày giỗ Âm lịch hằng năm, lễ tế Tổ, họp họ và báo danh tham dự.',
          },
          {
            href: '/archive',
            icon: FolderOpen,
            title: 'Tư liệu & Gia phả cổ',
            description:
              'Lưu giữ sắc phong, bản chụp phả cũ, hình ảnh từ đường và tư liệu dòng tộc.',
          },
        ]
      : []),
    ...(canAccessControl
      ? [
          {
            icon: ShieldCheck,
            href: '/access-control',
            title: 'Quản trị hệ thống',
            description: 'Quản lý tài khoản đăng nhập và phân quyền quản trị toàn hệ thống.',
          },
        ]
      : []),
  ];

  return (
    <div className="@container/main flex min-w-0 flex-col gap-6">
      <PageHeader
        title={`Kính chào, ${displayName}`}
        icon={<LayoutDashboard className="size-5" />}
        description="Hệ thống gìn giữ phả hệ, kết nối huyết thống Nội – Ngoại và tra cứu vai vế truyền thống Việt Nam."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="border-t-primary border-t-4">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs sm:text-sm">
              Sổ gia phả được quyền xem
            </CardDescription>
            <CardTitle className="text-2xl font-semibold">{genealogies?.meta.total ?? 0}</CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-t-primary/75 border-t-4">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs sm:text-sm">
              Hồ sơ cá nhân đã ghi nhận
            </CardDescription>
            <CardTitle className="text-2xl font-semibold">{persons?.meta.total ?? 0}</CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-t-primary/55 border-t-4">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs sm:text-sm">
              Đề xuất đang chờ Ban quản trị duyệt
            </CardDescription>
            <CardTitle className="text-2xl font-semibold">
              {pendingApprovals?.meta.total ?? 0}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card className="gap-0 overflow-hidden py-0">
        <CardHeader className="bg-muted/35 border-b px-5 py-4">
          <CardTitle className="text-base">Mục lục công việc thường dùng</CardTitle>
          <CardDescription className="text-xs sm:text-sm">
            Chọn mục bên dưới để mở nhanh sổ gia phả, tra cứu họ hàng hoặc xem lịch giỗ.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-4 sm:p-5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {quickActions.map((action) => {
              const Icon = action.icon;
              return (
                <Link
                  prefetch={false}
                  key={action.href}
                  href={action.href}
                  className="bg-background hover:bg-accent/60 hover:border-primary/40 focus-visible:ring-ring group flex items-start gap-3.5 rounded-xl border p-4 transition-all hover:shadow-xs focus-visible:ring-2 focus-visible:outline-none"
                >
                  <div className="bg-primary/10 text-primary ring-primary/15 group-hover:bg-primary/15 flex size-10 shrink-0 items-center justify-center rounded-lg ring-1 transition-colors">
                    <Icon className="size-4.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="text-foreground block truncate text-sm font-semibold tracking-tight">
                      {action.title}
                    </span>
                    <p className="text-muted-foreground mt-1 line-clamp-2 text-xs leading-relaxed">
                      {action.description}
                    </p>
                  </div>
                  <ArrowRight className="text-muted-foreground/60 group-hover:text-primary mt-1 size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                </Link>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
