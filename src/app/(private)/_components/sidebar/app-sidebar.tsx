'use client';

import {
  Car,
  Bell,
  Boxes,
  Truck,
  Users,
  Wallet,
  Wrench,
  Settings,
  BarChart3,
  Building2,
  UserCheck,
  Warehouse,
  ScrollText,
  ShieldCheck,
  ShoppingCart,
  ClipboardList,
  MessageCircle,
  LayoutDashboard,
} from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { useShallow } from 'zustand/react/shallow';

import {
  Sidebar,
  SidebarMenu,
  SidebarFooter,
  SidebarHeader,
  SidebarContent,
  SidebarMenuItem,
  SidebarMenuButton,
} from '@/components/ui/sidebar';
import { NavMain } from './nav-main';
import { NavUser } from './nav-user';
import { useI18n } from '@/providers/i18n-provider';
import { UnreadBadge } from '@/components/ui/unread-badge';
import { hasPermission, canViewAccessControl } from '@/lib/auth/permissions';
import { useChatUnreadStore } from '@/stores/chat-unread/chat-unread-provider';
import { usePreferencesStore } from '@/stores/preferences/preferences-provider';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { t } = useI18n();

  const { sidebarVariant, sidebarCollapsible } = usePreferencesStore(
    useShallow((s) => ({
      sidebarVariant: s.sidebarVariant,
      sidebarCollapsible: s.sidebarCollapsible,
    })),
  );

  const currentPermissions = useCurrentUserStore((state) => state.currentUser?.permissions);

  const notificationUnreadCount = useChatUnreadStore((state) => state.notificationUnreadCount);
  const unreadConversationCount = useChatUnreadStore((state) => state.unreadConversationCount);

  const permissions = currentPermissions ?? [];
  const canAccessControl = canViewAccessControl(permissions);

  const workspaceItems = [
    {
      url: '/home',
      icon: LayoutDashboard,
      title: t.sidebar.home,
    },
    ...(hasPermission(permissions, 'chat', 'read')
      ? [
          {
            url: '/messages',
            icon: MessageCircle,
            title: t.sidebar.messages,
            badge:
              unreadConversationCount > 0 ? (
                <UnreadBadge count={unreadConversationCount} />
              ) : undefined,
          },
        ]
      : []),
    ...(hasPermission(permissions, 'notifications', 'read')
      ? [
          {
            icon: Bell,
            url: '/notifications',
            title: t.sidebar.notifications,
            badge:
              notificationUnreadCount > 0 ? (
                <UnreadBadge count={notificationUnreadCount} />
              ) : undefined,
          },
        ]
      : []),
  ];

  const erpSalesItems = [
    ...(hasPermission(permissions, 'erp_reports', 'read')
      ? [{ icon: LayoutDashboard, url: '/erp/dashboard', title: 'Bảng điều hành ERP' }]
      : []),
    ...(hasPermission(permissions, 'erp_crm', 'read')
      ? [{ icon: UserCheck, url: '/erp/crm', title: 'CRM & Lái thử' }]
      : []),
    ...(hasPermission(permissions, 'erp_sales', 'read')
      ? [{ url: '/erp/sales', icon: ClipboardList, title: 'Bán hàng & Báo giá' }]
      : []),
  ];

  const erpOpsItems = [
    ...(hasPermission(permissions, 'erp_inventory', 'read')
      ? [{ icon: Boxes, title: 'Kho xe (VIN)', url: '/erp/inventory' }]
      : []),
    ...(hasPermission(permissions, 'erp_procurement', 'read')
      ? [{ icon: ShoppingCart, title: 'Mua hàng (PO)', url: '/erp/procurement' }]
      : []),
    ...(hasPermission(permissions, 'erp_service', 'read')
      ? [{ icon: Settings, url: '/erp/service', title: 'Dịch vụ hậu mãi' }]
      : []),
    ...(hasPermission(permissions, 'erp_parts', 'read')
      ? [{ icon: Wrench, url: '/erp/parts', title: 'Kho phụ tùng' }]
      : []),
  ];

  const erpFinanceItems = [
    ...(hasPermission(permissions, 'erp_finance', 'read')
      ? [{ icon: Wallet, url: '/erp/finance', title: 'Tài chính & Thu chi' }]
      : []),
    ...(hasPermission(permissions, 'erp_reports', 'read')
      ? [{ icon: BarChart3, url: '/erp/reports', title: 'Báo cáo & Xuất Excel' }]
      : []),
  ];

  const erpMasterItems = [
    ...(hasPermission(permissions, 'erp_catalog', 'read')
      ? [{ icon: Car, url: '/erp/catalog', title: 'Danh mục xe' }]
      : []),
    ...(hasPermission(permissions, 'erp_customers', 'read')
      ? [{ icon: Users, title: 'Khách hàng', url: '/erp/customers' }]
      : []),
    ...(hasPermission(permissions, 'erp_suppliers', 'read')
      ? [{ icon: Truck, title: 'Nhà cung cấp', url: '/erp/suppliers' }]
      : []),
    ...(hasPermission(permissions, 'erp_warehouses', 'read')
      ? [{ icon: Warehouse, title: 'Kho bãi', url: '/erp/warehouses' }]
      : []),
    ...(hasPermission(permissions, 'erp_org', 'read')
      ? [{ icon: Building2, url: '/erp/org', title: 'Tổ chức & Nhân sự' }]
      : []),
  ];

  const canReadAudit = hasPermission(permissions, 'audit', 'read');

  const adminItems = [
    ...(canAccessControl
      ? [
          {
            icon: ShieldCheck,
            url: '/access-control',
            title: t.sidebar.accessControl,
          },
        ]
      : []),
    ...(canReadAudit
      ? [
          {
            icon: ScrollText,
            url: '/system-audit',
            title: t.sidebar.systemAudit,
          },
        ]
      : []),
  ];

  return (
    <Sidebar {...props} variant={sidebarVariant} collapsible={sidebarCollapsible}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild size="lg" className="gap-2.5">
              <Link href="/home" prefetch={false}>
                <div className="bg-primary/10 ring-primary/15 flex size-8 shrink-0 items-center justify-center rounded-lg ring-1">
                  <Image
                    width={20}
                    height={20}
                    alt="Mimkat Auto ERP"
                    src="/images/logo.png"
                    className="size-5 shrink-0 object-contain"
                  />
                </div>
                <div className="grid flex-1 text-left leading-tight">
                  <span className="truncate text-sm font-semibold tracking-tight">
                    Mimkat Auto ERP
                  </span>
                  <span className="text-muted-foreground truncate text-[11px]">
                    Quản lý đại lý ô tô
                  </span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain
          items={[
            {
              id: 1,
              items: workspaceItems,
              label: t.shell.workspace,
            },
            ...(erpSalesItems.length > 0
              ? [{ id: 2, items: erpSalesItems, label: 'Kinh doanh & CRM' }]
              : []),
            ...(erpOpsItems.length > 0
              ? [{ id: 3, items: erpOpsItems, label: 'Kho vận & Xưởng' }]
              : []),
            ...(erpFinanceItems.length > 0
              ? [{ id: 4, items: erpFinanceItems, label: 'Tài chính & Báo cáo' }]
              : []),
            ...(erpMasterItems.length > 0
              ? [{ id: 5, items: erpMasterItems, label: 'Danh mục nền' }]
              : []),
            ...(adminItems.length > 0
              ? [
                  {
                    id: 6,
                    items: adminItems,
                    label: t.shell.administration,
                  },
                ]
              : []),
          ]}
        />
      </SidebarContent>
      <SidebarFooter>
        <NavUser />
      </SidebarFooter>
    </Sidebar>
  );
}
